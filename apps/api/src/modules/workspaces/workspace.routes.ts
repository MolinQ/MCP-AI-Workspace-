import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  conversationInputSchema,
  conversationSchema,
  conversationSearchSchema,
  workspaceInputSchema,
  workspaceSchema,
  workspaceUpdateSchema,
} from '@mcp-ai/shared';

const idParams = z.object({ id: z.string().uuid() });

export const workspaceRoutes: FastifyPluginAsyncZod = async (app) => {
  const workspaces = app.services.workspaces;
  const conversations = app.services.conversations;
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/',
    { schema: { response: { 200: z.array(workspaceSchema) } } },
    async (request) => workspaces.list(request.user.sub),
  );

  app.post(
    '/',
    { schema: { body: workspaceInputSchema, response: { 201: workspaceSchema } } },
    async (request, reply) =>
      reply.status(201).send(await workspaces.create(request.user.sub, request.body)),
  );

  app.patch(
    '/:id',
    {
      schema: {
        params: idParams,
        body: workspaceUpdateSchema,
        response: { 200: workspaceSchema },
      },
    },
    async (request) =>
      workspaces.update(request.user.sub, request.params.id, request.body),
  );

  app.delete(
    '/:id',
    { schema: { params: idParams, response: { 204: z.null() } } },
    async (request, reply) => {
      await workspaces.remove(request.user.sub, request.params.id);
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/:id/conversations',
    {
      schema: {
        params: idParams,
        querystring: conversationSearchSchema,
        response: { 200: z.array(conversationSchema) },
      },
    },
    async (request) =>
      conversations.list(request.user.sub, request.params.id, request.query.search),
  );

  app.post(
    '/:id/conversations',
    {
      schema: {
        params: idParams,
        body: conversationInputSchema,
        response: { 201: conversationSchema },
      },
    },
    async (request, reply) =>
      reply
        .status(201)
        .send(
          await conversations.create(
            request.user.sub,
            request.params.id,
            request.body.title,
          ),
        ),
  );
};
