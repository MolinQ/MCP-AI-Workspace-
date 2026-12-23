import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JWT } from '@fastify/jwt';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthRepository } from './auth.repository.js';
import { TokenService } from './token.service.js';

const user = {
  id: 'user-1',
  email: 'demo@local.dev',
  name: 'Demo',
  passwordHash: 'hash',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

function storedToken(overrides: Record<string, unknown> = {}) {
  return {
    id: 'token-1',
    tokenHash: sha256('refresh-1'),
    familyId: 'family-1',
    userId: user.id,
    user,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe('TokenService', () => {
  const repository = {
    createRefreshToken: vi.fn(),
    deleteExpiredRefreshTokens: vi.fn(),
    findRefreshTokenByHash: vi.fn(),
    rotateRefreshToken: vi.fn(),
    revokeRefreshToken: vi.fn(),
    revokeTokenFamily: vi.fn(),
  };
  const jwt = { sign: vi.fn(() => 'access-token') } as unknown as JWT;
  let service: TokenService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TokenService(
      jwt,
      repository as unknown as AuthRepository,
      { REFRESH_TOKEN_TTL_DAYS: 7 },
    );
  });

  it('issues a token pair and stores only the refresh token hash', async () => {
    const tokens = await service.issue(user);

    expect(tokens.accessToken).toBe('access-token');
    const saved = repository.createRefreshToken.mock.calls[0]?.[0];
    expect(saved.tokenHash).toBe(sha256(tokens.refreshToken));
    expect(saved.tokenHash).not.toBe(tokens.refreshToken);
  });

  it('rotates a valid refresh token within the same family', async () => {
    repository.findRefreshTokenByHash.mockResolvedValue(storedToken());

    const result = await service.rotate('refresh-1');

    expect(result.user.id).toBe(user.id);
    expect(repository.rotateRefreshToken).toHaveBeenCalledWith(
      'token-1',
      expect.objectContaining({ familyId: 'family-1', userId: user.id }),
    );
  });

  it('rejects a missing refresh token', async () => {
    await expect(service.rotate(undefined)).rejects.toBeInstanceOf(AppError);
  });

  it('rejects an expired refresh token', async () => {
    repository.findRefreshTokenByHash.mockResolvedValue(
      storedToken({ expiresAt: new Date(Date.now() - 1000) }),
    );

    await expect(service.rotate('refresh-1')).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
  });

  it('revokes the whole family when a long-revoked token is reused', async () => {
    repository.findRefreshTokenByHash.mockResolvedValue(
      storedToken({ revokedAt: new Date(Date.now() - 60_000) }),
    );

    await expect(service.rotate('refresh-1')).rejects.toBeInstanceOf(AppError);
    expect(repository.revokeTokenFamily).toHaveBeenCalledWith('family-1');
  });

  it('keeps the family during the grace period for concurrent refreshes', async () => {
    repository.findRefreshTokenByHash.mockResolvedValue(
      storedToken({ revokedAt: new Date() }),
    );

    await expect(service.rotate('refresh-1')).rejects.toBeInstanceOf(AppError);
    expect(repository.revokeTokenFamily).not.toHaveBeenCalled();
  });
});
