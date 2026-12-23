import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { serverInputSchema, serverSchema } from '@mcp-ai/shared';

const idParams = z.object({ id: z.string().uuid() });

export const mcpServerRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = app.services.servers;
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/',
    { schema: { response: { 200: z.array(serverSchema) } } },
    async (request) => service.list(request.user.sub),
  );

  app.post(
    '/',
    { schema: { body: serverInputSchema, response: { 201: serverSchema } } },
    async (request, reply) =>
      reply.status(201).send(await service.create(request.user.sub, request.body)),
  );

  app.get(
    '/:id',
    { schema: { params: idParams, response: { 200: serverSchema } } },
    async (request) => service.get(request.user.sub, request.params.id),
  );

  app.put(
    '/:id',
    {
      schema: {
        params: idParams,
        body: serverInputSchema,
        response: { 200: serverSchema },
      },
    },
    async (request) =>
      service.update(request.user.sub, request.params.id, request.body),
  );

  app.delete(
    '/:id',
    { schema: { params: idParams, response: { 204: z.null() } } },
    async (request, reply) => {
      await service.remove(request.user.sub, request.params.id);
      return reply.status(204).send(null);
    },
  );

  app.post(
    '/:id/connect',
    { schema: { params: idParams, response: { 200: serverSchema } } },
    async (request) => service.connect(request.user.sub, request.params.id),
  );

  app.post(
    '/:id/disconnect',
    { schema: { params: idParams, response: { 200: serverSchema } } },
    async (request) => service.disconnect(request.user.sub, request.params.id),
  );

  app.post(
    '/:id/refresh',
    { schema: { params: idParams, response: { 200: serverSchema } } },
    async (request) => service.refresh(request.user.sub, request.params.id),
  );
};
