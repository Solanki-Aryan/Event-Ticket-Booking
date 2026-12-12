import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { API_URL } from './env';

const ACCESS_TOKEN_KEY = 'accessToken';
const REFRESH_TOKEN_KEY = 'refreshToken';

let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
  if (token) sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  else sessionStorage.removeItem(ACCESS_TOKEN_KEY);
};

export const setSessionTokens = (access: string, refresh: string): void => {
  accessToken = access;
  sessionStorage.setItem(ACCESS_TOKEN_KEY, access);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refresh);
};

export const getRefreshToken = (): string | null => sessionStorage.getItem(REFRESH_TOKEN_KEY);

export const clearSessionTokens = (): void => {
  accessToken = null;
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
};

const expireSession = (): void => {
  const hadSession = accessToken !== null || getRefreshToken() !== null;
  clearSessionTokens();
  if (hadSession) onSessionExpired?.();
};

export const getAccessToken = (): string | null => accessToken;
export const setSessionExpiredHandler = (handler: (() => void) | null): void => {
  onSessionExpired = handler;
};

export const api = axios.create({ baseURL: API_URL, withCredentials: true });

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing: Promise<string> | null = null;

/** Single-flight refresh: concurrent 401s share one refresh request (important for token rotation). */
export function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.reject(new Error('Refresh token is missing'));

  refreshing ??= axios
    .post<{ data: { accessToken: string; refreshToken: string } }>(
      `${API_URL}/auth/refresh`,
      { refreshToken },
      { withCredentials: true },
    )
    .then((res) => {
      const { accessToken: nextAccessToken, refreshToken: nextRefreshToken } = res.data.data;
      setSessionTokens(nextAccessToken, nextRefreshToken);
      return nextAccessToken;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type RetriableConfig = AxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetriableConfig | undefined;
    const code = error.response?.data?.error?.code;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall && code === 'TOKEN_EXPIRED') {
      original._retried = true;
      try {
        const token = await refreshAccessToken();
        original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
        return api(original);
      } catch (refreshError) {
        if (axios.isAxiosError<ApiErrorBody>(refreshError) && refreshError.response?.status !== 401) {
          return Promise.reject(refreshError);
        }
        expireSession();
      }
    } else if (error.response?.status === 401 && !isAuthCall && code === 'SESSION_REVOKED') {
      expireSession();
    }
    return Promise.reject(error);
  },
);

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: { path: string; message: string }[] };
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data?.error;
    if (body?.details?.length)
      return `${body.message}: ${body.details.map((d) => `${d.path} ${d.message}`).join('; ')}`;
    if (body?.message) return body.message;
    if (!error.response) return 'Cannot reach the server. Check your connection.';
  }
  return fallback;
}

export function getErrorCode(error: unknown): string | undefined {
  return axios.isAxiosError<ApiErrorBody>(error) ? error.response?.data?.error?.code : undefined;
}
