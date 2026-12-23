import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  User,
} from '@mcp-ai/shared';
import { httpClient } from '@/shared/api/http-client';

export const authService = {
  async getCurrentUser(signal?: AbortSignal): Promise<User> {
    const { user } = await httpClient.get<AuthResponse>('/auth/me', { signal });
    return user;
  },

  async login(payload: LoginPayload): Promise<User> {
    const { user } = await httpClient.post<AuthResponse>('/auth/login', {
      body: payload,
      skipAuthRefresh: true,
    });
    return user;
  },

  async register(payload: RegisterPayload): Promise<User> {
    const { user } = await httpClient.post<AuthResponse>('/auth/register', {
      body: payload,
      skipAuthRefresh: true,
    });
    return user;
  },

  logout(): Promise<void> {
    return httpClient.post<void>('/auth/logout', { skipAuthRefresh: true });
  },
};
