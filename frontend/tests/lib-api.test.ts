import axios, { AxiosAdapter } from 'axios';
import { api, clearSessionTokens, setSessionExpiredHandler, setSessionTokens } from '../src/lib/api';
import { authService } from '../src/services/auth.service';
import { User } from '../src/types';

const user: User = {
  id: 'user-1',
  firstName: 'Alice',
  lastName: 'Anderson',
  email: 'alice@example.test',
  role: 'USER',
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const adapterResponse = (config: Parameters<AxiosAdapter>[0], data: unknown) => ({
  data,
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});

beforeEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
  clearSessionTokens();
  setSessionExpiredHandler(null);
});

describe('authentication token flow', () => {
  it('uses the stored access token for normal API requests', async () => {
    setSessionTokens('access-valid', 'refresh-valid');
    const adapter = jest.fn(async (config) => {
      expect(config.headers.Authorization).toBe('Bearer access-valid');
      return adapterResponse(config, { success: true, data: { ok: true } });
    });
    api.defaults.adapter = adapter as AxiosAdapter;
    const refresh = jest.spyOn(axios, 'post');

    await expect(api.get('/users/me')).resolves.toMatchObject({ data: { success: true } });

    expect(refresh).not.toHaveBeenCalled();
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('stores both tokens from login and restores a rotated session', async () => {
    api.defaults.adapter = (async (config) =>
      adapterResponse(config, {
        success: true,
        data: { accessToken: 'access-1', refreshToken: 'refresh-1', user },
      })) as AxiosAdapter;

    await expect(authService.login(user.email, 'password')).resolves.toEqual(user);
    expect(sessionStorage.getItem('accessToken')).toBe('access-1');
    expect(sessionStorage.getItem('refreshToken')).toBe('refresh-1');

    const refresh = jest.spyOn(axios, 'post').mockResolvedValue({
      data: {
        success: true,
        data: { accessToken: 'access-2', refreshToken: 'refresh-2', user },
      },
    });
    clearSessionTokens();
    sessionStorage.setItem('refreshToken', 'refresh-1');

    await expect(authService.restoreSession()).resolves.toEqual(user);
    expect(refresh).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      { refreshToken: 'refresh-1' },
      { withCredentials: true },
    );
    expect(sessionStorage.getItem('accessToken')).toBe('access-2');
    expect(sessionStorage.getItem('refreshToken')).toBe('refresh-2');
  });

  it('single-flights refresh and retries every failed request with the new access token', async () => {
    setSessionTokens('access-old', 'refresh-old');
    const adapter = jest.fn(async (config) => {
      if (config.headers.Authorization === 'Bearer access-new') {
        return adapterResponse(config, { success: true, data: { ok: true } });
      }
      throw Object.assign(new Error('expired'), {
        isAxiosError: true,
        config,
        response: {
          status: 401,
          data: { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Expired' } },
        },
      });
    });
    api.defaults.adapter = adapter as AxiosAdapter;
    const refresh = jest.spyOn(axios, 'post').mockResolvedValue({
      data: {
        success: true,
        data: { accessToken: 'access-new', refreshToken: 'refresh-new' },
      },
    });

    await Promise.all([api.get('/users/me'), api.get('/events')]);

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      { refreshToken: 'refresh-old' },
      { withCredentials: true },
    );
    expect(adapter).toHaveBeenCalledTimes(4);
    expect(sessionStorage.getItem('accessToken')).toBe('access-new');
    expect(sessionStorage.getItem('refreshToken')).toBe('refresh-new');
  });

  it('clears both tokens and expires the session when refresh is rejected', async () => {
    setSessionTokens('access-old', 'refresh-old');
    api.defaults.adapter = (async (config) => {
      throw Object.assign(new Error('expired'), {
        isAxiosError: true,
        config,
        response: {
          status: 401,
          data: { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Expired' } },
        },
      });
    }) as AxiosAdapter;
    jest.spyOn(axios, 'post').mockRejectedValue(
      Object.assign(new Error('refresh expired'), {
        isAxiosError: true,
        response: {
          status: 401,
          data: { success: false, error: { code: 'REFRESH_TOKEN_EXPIRED', message: 'Expired' } },
        },
      }),
    );
    const onExpired = jest.fn();
    setSessionExpiredHandler(onExpired);

    await expect(api.get('/users/me')).rejects.toBeDefined();
    await expect(api.get('/users/me')).rejects.toBeDefined();

    expect(sessionStorage.getItem('accessToken')).toBeNull();
    expect(sessionStorage.getItem('refreshToken')).toBeNull();
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });
});
