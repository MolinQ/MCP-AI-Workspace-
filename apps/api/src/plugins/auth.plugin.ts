import fp from 'fastify-plugin';
import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import type { FastifyRequest } from 'fastify';
import { ErrorCode } from '@mcp-ai/shared';
import { AppError } from '../common/errors/app-error.js';
import { ACCESS_TOKEN_COOKIE } from '../modules/auth/auth.cookies.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

export const authPlugin = fp(
  async (app) => {
    await app.register(fastifyCookie);
    await app.register(fastifyJwt, {
      secret: app.config.JWT_ACCESS_SECRET,
      cookie: { cookieName: ACCESS_TOKEN_COOKIE, signed: false },
      sign: { expiresIn: app.config.ACCESS_TOKEN_TTL_SECONDS },
    });

    app.decorate('authenticate', async (request: FastifyRequest) => {
      try {
        await request.jwtVerify();
      } catch {
        throw AppError.unauthorized(
          'Session expired, please sign in again',
          ErrorCode.SessionExpired,
        );
      }
    });
  },
  { name: 'auth', dependencies: ['config'] },
);
