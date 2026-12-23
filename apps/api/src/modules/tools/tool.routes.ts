import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  executionSchema,
  manualExecutionInputSchema,
  resourceContentSchema,
  resourceSchema,
  toolPolicyInputSchema,
  toolSchema,
} from '@mcp-ai/shared';

const toolParams = z.object({
  serverId: z.string().uuid(),
  toolName: z.string().min(1),
});

export const toolRoutes: FastifyPluginAsyncZod = async (app) => {
  const catalog = app.services.catalog;
  const executions = app.services.executions;
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/tools',
    { schema: { response: { 200: z.array(toolSchema) } } },
    async (request) => catalog.listTools(request.user.sub),
  );

  app.put(
    '/servers/:serverId/tools/:toolName/policy',
    {
      schema: {
        params: toolParams,
        body: toolPolicyInputSchema,
        response: { 200: toolSchema },
      },
    },
    async (request) =>
      catalog.setPolicy(
        request.user.sub,
        request.params.serverId,
        request.params.toolName,
        request.body.policy,
      ),
  );

  app.put(
    '/servers/:serverId/policy',
    {
      schema: {
        params: z.object({ serverId: z.string().uuid() }),
        body: toolPolicyInputSchema,
        response: { 200: z.array(toolSchema) },
      },
    },
    async (request) =>
      catalog.setServerPolicy(
        request.user.sub,
        request.params.serverId,
        request.body.policy,
      ),
  );

  app.post(
    '/servers/:serverId/tools/:toolName/executions',
    {
      schema: {
        params: toolParams,
        body: manualExecutionInputSchema,
        response: { 202: executionSchema },
      },
    },
    async (request, reply) => {
      const execution = await executions.startManual(
        request.user.sub,
        request.params.serverId,
        request.params.toolName,
        request.body.arguments,
      );
      return reply.status(202).send(execution);
    },
  );

  app.get(
    '/resources',
    { schema: { response: { 200: z.array(resourceSchema) } } },
    async (request) => catalog.listResources(request.user.sub),
  );

  app.get(
    '/servers/:serverId/resources/read',
    {
      schema: {
        params: z.object({ serverId: z.string().uuid() }),
        querystring: z.object({ uri: z.string().min(1) }),
        response: { 200: z.array(resourceContentSchema) },
      },
    },
    async (request) =>
      catalog.readResource(
        request.user.sub,
        request.params.serverId,
        request.query.uri,
      ),
  );
};
