import { api, setAccessToken } from '../lib/api';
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
    const res = await api.post<{ data: { accessToken: string; user: User } }>('/auth/login', { email, password });
    setAccessToken(res.data.data.accessToken);
    return res.data.data.user;
  },
  /** Restores a session from the HTTP-only refresh cookie (used on page load). */
  async restoreSession(): Promise<User | null> {
    try {
      const res = await axios.post<{ data: { accessToken: string; user: User } }>(
        `${API_URL}/auth/refresh`,
        {},
        { withCredentials: true },
      );
      setAccessToken(res.data.data.accessToken);
      return res.data.data.user;
    } catch {
      return null;
    }
  },
  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },
  async updateProfile(input: { firstName: string; lastName: string }): Promise<User> {
    return (await api.patch<{ data: User }>('/users/me', input)).data.data;
  },
};
