import Fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Env } from './config/env.js';
import { agentRoutes } from './modules/agent/agent.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { conversationRoutes } from './modules/conversations/conversation.routes.js';
import { eventsRoutes } from './modules/events/events.routes.js';
import { executionRoutes } from './modules/executions/execution.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { llmRoutes } from './modules/llm/llm.routes.js';
import { mcpServerRoutes } from './modules/mcp/mcp-server.routes.js';
import { toolRoutes } from './modules/tools/tool.routes.js';
import { workspaceRoutes } from './modules/workspaces/workspace.routes.js';
import { authPlugin } from './plugins/auth.plugin.js';
import { configPlugin } from './plugins/config.plugin.js';
import { errorHandlerPlugin } from './plugins/error-handler.plugin.js';
import { prismaPlugin } from './plugins/prisma.plugin.js';
import { servicesPlugin } from './plugins/services.plugin.js';

export async function buildApp(env: Env) {
  const app = Fastify({
    logger: { level: env.NODE_ENV === 'production' ? 'info' : 'debug' },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(configPlugin, { env });
  await app.register(errorHandlerPlugin);
  await app.register(fastifyCors, { origin: env.WEB_ORIGIN, credentials: true });
  await app.register(prismaPlugin);
  await app.register(authPlugin);
  await app.register(servicesPlugin);

  await app.register(
    async (api) => {
      await api.register(healthRoutes, { prefix: '/health' });
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(eventsRoutes, { prefix: '/events' });
      await api.register(mcpServerRoutes, { prefix: '/servers' });
      await api.register(toolRoutes);
      await api.register(executionRoutes, { prefix: '/executions' });
      await api.register(workspaceRoutes, { prefix: '/workspaces' });
      await api.register(conversationRoutes, { prefix: '/conversations' });
      await api.register(agentRoutes);
      await api.register(llmRoutes, { prefix: '/llm' });
    },
    { prefix: '/api' },
  );

  return app;
}
