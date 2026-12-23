import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { retryRunSchema, runSchema } from '@mcp-ai/shared';

const idParams = z.object({ id: z.string().uuid() });

export const agentRoutes: FastifyPluginAsyncZod = async (app) => {
  const runs = app.services.runs;
  app.addHook('onRequest', app.authenticate);

  app.post(
    '/runs/:id/cancel',
    { schema: { params: idParams, response: { 200: runSchema } } },
    async (request) => runs.cancel(request.user.sub, request.params.id),
  );

  app.post(
    '/runs/:id/retry',
    {
      schema: {
        params: idParams,
        body: retryRunSchema,
        response: { 202: runSchema },
      },
    },
    async (request, reply) =>
      reply
        .status(202)
        .send(
          await runs.retry(request.user.sub, request.params.id, request.body.llm),
        ),
  );
};
