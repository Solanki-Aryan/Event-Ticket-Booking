import axios, { AxiosError, AxiosRequestConfig } from 'axios';

const API_URL = import.meta.env.VITE_API_URL ?? '/api';

/** The access token lives in memory only (never localStorage) to limit XSS exposure. */
let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export const setAccessToken = (token: string | null): void => {
  accessToken = token;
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
  refreshing ??= axios
    .post<{ data: { accessToken: string } }>(`${API_URL}/auth/refresh`, {}, { withCredentials: true })
    .then((res) => {
      accessToken = res.data.data.accessToken;
      return accessToken;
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
      } catch {
        setAccessToken(null);
        onSessionExpired?.();
      }
    } else if (error.response?.status === 401 && !isAuthCall && code === 'SESSION_REVOKED') {
      setAccessToken(null);
      onSessionExpired?.();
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
    if (body?.details?.length) return `${body.message}: ${body.details.map((d) => `${d.path} ${d.message}`).join('; ')}`;
    if (body?.message) return body.message;
    if (!error.response) return 'Cannot reach the server. Check your connection.';
  }
  return fallback;
}

export function getErrorCode(error: unknown): string | undefined {
  return axios.isAxiosError<ApiErrorBody>(error) ? error.response?.data?.error?.code : undefined;
}
