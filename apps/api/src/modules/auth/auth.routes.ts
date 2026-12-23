import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  authResponseSchema,
  loginSchema,
  registerSchema,
} from '@mcp-ai/shared';
import { PasswordHasher } from '../../common/security/password-hasher.js';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  setAuthCookies,
} from './auth.cookies.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { TokenService } from './token.service.js';

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  const repository = new AuthRepository(app.prisma);
  const tokens = new TokenService(app.jwt, repository, app.config);
  const service = new AuthService(repository, tokens, new PasswordHasher());

  app.post(
    '/register',
    {
      schema: { body: registerSchema, response: { 201: authResponseSchema } },
    },
    async (request, reply) => {
      const result = await service.register(request.body);
      setAuthCookies(reply, result.tokens, app.config);
      return reply.status(201).send({ user: result.user });
    },
  );

  app.post(
    '/login',
    { schema: { body: loginSchema, response: { 200: authResponseSchema } } },
    async (request, reply) => {
      const result = await service.login(request.body);
      setAuthCookies(reply, result.tokens, app.config);
      return { user: result.user };
    },
  );

  app.post(
    '/refresh',
    { schema: { response: { 200: authResponseSchema } } },
    async (request, reply) => {
      try {
        const result = await service.refresh(
          request.cookies[REFRESH_TOKEN_COOKIE],
        );
        setAuthCookies(reply, result.tokens, app.config);
        return { user: result.user };
      } catch (error) {
        clearAuthCookies(reply);
        throw error;
      }
    },
  );

  app.post(
    '/logout',
    { schema: { response: { 204: z.null() } } },
    async (request, reply) => {
      await service.logout(request.cookies[REFRESH_TOKEN_COOKIE]);
      clearAuthCookies(reply);
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/me',
    {
      onRequest: [app.authenticate],
      schema: { response: { 200: authResponseSchema } },
    },
    async (request) => ({
      user: await service.getCurrentUser(request.user.sub),
    }),
  );
};
