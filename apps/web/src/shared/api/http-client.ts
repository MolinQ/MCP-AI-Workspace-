import { apiErrorBodySchema } from '@mcp-ai/shared';
import { env } from '../config/env';
import { ApiError } from './api-error';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
}

type UnauthorizedListener = () => void;

export class HttpClient {
  private readonly baseUrl: string;
  private readonly refreshPath: string;
  private refreshInFlight: Promise<boolean> | null = null;
  private readonly unauthorizedListeners = new Set<UnauthorizedListener>();

  constructor(baseUrl: string, refreshPath: string) {
    this.baseUrl = baseUrl;
    this.refreshPath = refreshPath;
  }

  get<T>(path: string, options?: RequestOptions) {
    return this.request<T>('GET', path, options);
  }

  post<T>(path: string, options?: RequestOptions) {
    return this.request<T>('POST', path, options);
  }

  put<T>(path: string, options?: RequestOptions) {
    return this.request<T>('PUT', path, options);
  }

  patch<T>(path: string, options?: RequestOptions) {
    return this.request<T>('PATCH', path, options);
  }

  delete<T>(path: string, options?: RequestOptions) {
    return this.request<T>('DELETE', path, options);
  }

  onUnauthorized(listener: UnauthorizedListener) {
    this.unauthorizedListeners.add(listener);
    return () => {
      this.unauthorizedListeners.delete(listener);
    };
  }

  async request<T>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const response = await this.send(method, path, options);

    if (response.status === 401 && !options.skipAuthRefresh) {
      if (await this.refreshSession()) {
        return this.parse<T>(await this.send(method, path, options));
      }
      this.notifyUnauthorized();
    }

    return this.parse<T>(response);
  }

  private async send(
    method: HttpMethod,
    path: string,
    { body, signal }: RequestOptions,
  ) {
    const headers = new Headers({ Accept: 'application/json' });
    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
    }

    try {
      return await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        signal,
        credentials: 'include',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      throw ApiError.network();
    }
  }

  refreshSession() {
    this.refreshInFlight ??= this.send('POST', this.refreshPath, {})
      .then((response) => response.ok)
      .catch(() => false)
      .finally(() => {
        this.refreshInFlight = null;
      });
    return this.refreshInFlight;
  }

  private notifyUnauthorized() {
    this.unauthorizedListeners.forEach((listener) => listener());
  }

  private async parse<T>(response: Response): Promise<T> {
    if (response.status === 204) {
      return undefined as T;
    }

    const payload: unknown = await response.json().catch(() => null);

    if (response.ok) {
      return payload as T;
    }

    const parsed = apiErrorBodySchema.safeParse(payload);
    if (!parsed.success) {
      throw ApiError.unexpected(response.status);
    }

    const { code, message, fields } = parsed.data.error;
    throw new ApiError(response.status, code, message, fields);
  }
}

export const httpClient = new HttpClient(env.apiBaseUrl, '/auth/refresh');
