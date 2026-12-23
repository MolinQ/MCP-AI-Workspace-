import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { llmProviderSchema } from '@mcp-ai/shared';

export const llmRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.authenticate);

  app.get(
    '/providers',
    { schema: { response: { 200: z.array(llmProviderSchema) } } },
    async () => app.services.llm.list(),
  );
};
