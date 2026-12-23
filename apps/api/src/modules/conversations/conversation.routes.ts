import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  conversationDetailSchema,
  conversationSchema,
  renameConversationSchema,
  sendMessageResponseSchema,
  sendMessageSchema,
} from '@mcp-ai/shared';

const idParams = z.object({ id: z.string().uuid() });

export const conversationRoutes: FastifyPluginAsyncZod = async (app) => {
  const conversations = app.services.conversations;
  const runs = app.services.runs;
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/:id',
    { schema: { params: idParams, response: { 200: conversationDetailSchema } } },
    async (request) => conversations.getDetail(request.user.sub, request.params.id),
  );

  app.patch(
    '/:id',
    {
      schema: {
        params: idParams,
        body: renameConversationSchema,
        response: { 200: conversationSchema },
      },
    },
    async (request) =>
      conversations.rename(request.user.sub, request.params.id, request.body.title),
  );

  app.delete(
    '/:id',
    { schema: { params: idParams, response: { 204: z.null() } } },
    async (request, reply) => {
      await conversations.remove(request.user.sub, request.params.id);
      return reply.status(204).send(null);
    },
  );

  app.post(
    '/:id/messages',
    {
      schema: {
        params: idParams,
        body: sendMessageSchema,
        response: { 202: sendMessageResponseSchema },
      },
    },
    async (request, reply) =>
      reply
        .status(202)
        .send(
          await runs.sendMessage(
            request.user.sub,
            request.params.id,
            request.body.content,
            request.body.llm,
          ),
        ),
  );
};
