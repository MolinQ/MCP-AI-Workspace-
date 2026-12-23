import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { JWT } from '@fastify/jwt';
import { ErrorCode } from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { Env } from '../../config/env.js';
import type { IssuedTokens } from './auth.cookies.js';
import type { AuthRepository } from './auth.repository.js';

const REUSE_GRACE_PERIOD_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;

interface TokenSubject {
  id: string;
  email: string;
}

export class TokenService {
  private readonly jwt: JWT;
  private readonly repository: AuthRepository;
  private readonly config: Pick<Env, 'REFRESH_TOKEN_TTL_DAYS'>;

  constructor(
    jwt: JWT,
    repository: AuthRepository,
    config: Pick<Env, 'REFRESH_TOKEN_TTL_DAYS'>,
  ) {
    this.jwt = jwt;
    this.repository = repository;
    this.config = config;
  }

  async issue(subject: TokenSubject): Promise<IssuedTokens> {
    const issued = this.createPair(subject);
    await this.repository.deleteExpiredRefreshTokens(subject.id);
    await this.repository.createRefreshToken({
      tokenHash: this.hashToken(issued.refreshToken),
      familyId: randomUUID(),
      userId: subject.id,
      expiresAt: issued.refreshExpiresAt,
    });
    return issued;
  }

  async rotate(refreshToken: string | undefined) {
    if (!refreshToken) {
      throw this.sessionExpired();
    }

    const stored = await this.repository.findRefreshTokenByHash(
      this.hashToken(refreshToken),
    );
    if (!stored) {
      throw this.sessionExpired();
    }

    if (stored.revokedAt) {
      const revokedAgo = Date.now() - stored.revokedAt.getTime();
      if (revokedAgo > REUSE_GRACE_PERIOD_MS) {
        await this.repository.revokeTokenFamily(stored.familyId);
      }
      throw this.sessionExpired();
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw this.sessionExpired();
    }

    const issued = this.createPair(stored.user);
    await this.repository.rotateRefreshToken(stored.id, {
      tokenHash: this.hashToken(issued.refreshToken),
      familyId: stored.familyId,
      userId: stored.userId,
      expiresAt: issued.refreshExpiresAt,
    });

    return { user: stored.user, tokens: issued };
  }

  async revoke(refreshToken: string | undefined) {
    if (refreshToken) {
      await this.repository.revokeRefreshToken(this.hashToken(refreshToken));
    }
  }

  private createPair(subject: TokenSubject): IssuedTokens {
    return {
      accessToken: this.jwt.sign({ sub: subject.id, email: subject.email }),
      refreshToken: randomBytes(48).toString('base64url'),
      refreshExpiresAt: new Date(
        Date.now() + this.config.REFRESH_TOKEN_TTL_DAYS * DAY_MS,
      ),
    };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private sessionExpired() {
    return AppError.unauthorized(
      'Session expired, please sign in again',
      ErrorCode.SessionExpired,
    );
  }
}
