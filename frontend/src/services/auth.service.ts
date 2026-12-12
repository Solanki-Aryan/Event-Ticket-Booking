import { api, clearSessionTokens, getRefreshToken, setSessionTokens } from '../lib/api';
import { User } from '../types';
import axios from 'axios';
import { API_URL } from '../lib/env';

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export const authService = {
  async register(input: RegisterInput): Promise<User> {
    return (await api.post<{ data: User }>('/auth/register', input)).data.data;
  },
  async login(email: string, password: string): Promise<User> {
    const res = await api.post<{ data: { accessToken: string; refreshToken: string; user: User } }>('/auth/login', {
      email,
      password,
    });
    setSessionTokens(res.data.data.accessToken, res.data.data.refreshToken);
    return res.data.data.user;
  },
  /** Restores a session using the refresh token saved for this browser tab. */
  async restoreSession(): Promise<User | null> {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearSessionTokens();
      return null;
    }
    try {
      const res = await axios.post<{ data: { accessToken: string; refreshToken: string; user: User } }>(
        `${API_URL}/auth/refresh`,
        { refreshToken },
        { withCredentials: true },
      );
      setSessionTokens(res.data.data.accessToken, res.data.data.refreshToken);
      return res.data.data.user;
    } catch {
      clearSessionTokens();
      return null;
    }
  },
  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSessionTokens();
    }
  },
  async updateProfile(input: { firstName: string; lastName: string }): Promise<User> {
    return (await api.patch<{ data: User }>('/users/me', input)).data.data;
  },
};
