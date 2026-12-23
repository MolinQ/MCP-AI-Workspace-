import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { HttpClient } from './http-client';

function jsonResponse(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const unauthorized = () =>
  jsonResponse(401, {
    error: { code: 'SESSION_EXPIRED', message: 'Session expired' },
  });

describe('HttpClient', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let client: HttpClient;

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    client = new HttpClient('/api', '/auth/refresh');
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it('returns parsed JSON for successful responses', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    await expect(client.get('/items')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/items',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    );
  });

  it('refreshes the session once and retries after a 401', async () => {
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(jsonResponse(200, {}))
      .mockResolvedValueOnce(jsonResponse(200, { user: 'demo' }));

    await expect(client.get('/auth/me')).resolves.toEqual({ user: 'demo' });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/me',
      '/api/auth/refresh',
      '/api/auth/me',
    ]);
  });

  it('shares one refresh request between concurrent 401 responses', async () => {
    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) return jsonResponse(200, {});
      const refreshed = fetchMock.mock.calls.some(([called]) =>
        String(called).endsWith('/auth/refresh'),
      );
      return refreshed ? jsonResponse(200, { url }) : unauthorized();
    });

    await Promise.all([client.get('/a'), client.get('/b'), client.get('/c')]);

    const refreshCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith('/auth/refresh'),
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it('notifies listeners and throws when refresh fails', async () => {
    const listener = vi.fn();
    client.onUnauthorized(listener);
    fetchMock
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(unauthorized());

    await expect(client.get('/auth/me')).rejects.toMatchObject({
      status: 401,
      code: 'SESSION_EXPIRED',
    });
    expect(listener).toHaveBeenCalledOnce();
  });

  it('does not refresh when skipAuthRefresh is set', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, {
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid' },
      }),
    );

    await expect(
      client.post('/auth/login', { body: {}, skipAuthRefresh: true }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('maps validation errors with field details', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(400, {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Validation failed',
          fields: [{ path: 'email', message: 'Enter a valid email' }],
        },
      }),
    );

    const error = await client
      .post('/auth/register', { body: {}, skipAuthRefresh: true })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual([
      { path: 'email', message: 'Enter a valid email' },
    ]);
  });

  it('converts network failures into a network ApiError', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const error = await client.get('/items').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).isNetworkError).toBe(true);
  });

  it('returns undefined for 204 responses', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(client.post('/auth/logout')).resolves.toBeUndefined();
  });
});
