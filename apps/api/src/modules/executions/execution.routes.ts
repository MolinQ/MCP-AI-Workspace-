import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { approveExecutionInputSchema, executionSchema } from '@mcp-ai/shared';

const idParams = z.object({ id: z.string().uuid() });

export const executionRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = app.services.executions;
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/',
    { schema: { response: { 200: z.array(executionSchema) } } },
    async (request) => service.listRecentManual(request.user.sub),
  );

  app.post(
    '/:id/approve',
    {
      schema: {
        params: idParams,
        body: approveExecutionInputSchema,
        response: { 200: executionSchema },
      },
    },
    async (request) =>
      service.approve(request.user.sub, request.params.id, request.body.trust),
  );

  app.post(
    '/:id/reject',
    { schema: { params: idParams, response: { 200: executionSchema } } },
    async (request) => service.reject(request.user.sub, request.params.id),
  );

  app.post(
    '/:id/cancel',
    { schema: { params: idParams, response: { 200: executionSchema } } },
    async (request) => service.cancel(request.user.sub, request.params.id),
  );

  app.post(
    '/:id/retry',
    { schema: { params: idParams, response: { 202: executionSchema } } },
    async (request, reply) =>
      reply.status(202).send(await service.retry(request.user.sub, request.params.id)),
  );
};
