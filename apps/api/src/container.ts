import type { FastifyBaseLogger } from 'fastify';
import type { Env } from './config/env.js';
import type { PrismaClient } from './generated/prisma/client.js';
import { AgentRunner } from './modules/agent/agent-runner.js';
import { RunService } from './modules/agent/run.service.js';
import { ConversationRepository } from './modules/conversations/conversation.repository.js';
import { ConversationService } from './modules/conversations/conversation.service.js';
import { MessageRepository } from './modules/conversations/message.repository.js';
import { RunRepository } from './modules/conversations/run.repository.js';
import { EventBus } from './modules/events/event-bus.js';
import { ExecutionRepository } from './modules/executions/execution.repository.js';
import { ExecutionService } from './modules/executions/execution.service.js';
import { createLlmProviderConfigs } from './modules/llm/llm.config.js';
import { LlmRegistry } from './modules/llm/llm-registry.js';
import { McpConnectionManager } from './modules/mcp/connection-manager.js';
import { McpServerRepository } from './modules/mcp/mcp-server.repository.js';
import { McpServerService } from './modules/mcp/mcp-server.service.js';
import { TransportFactory } from './modules/mcp/transport-factory.js';
import { PermissionRepository } from './modules/tools/permission.repository.js';
import { ToolCatalogService } from './modules/tools/tool-catalog.service.js';
import { WorkspaceRepository } from './modules/workspaces/workspace.repository.js';
import { WorkspaceService } from './modules/workspaces/workspace.service.js';

export function createContainer(deps: {
  prisma: PrismaClient;
  config: Env;
  logger: FastifyBaseLogger;
}) {
  const { prisma, config, logger } = deps;

  const events = new EventBus();
  const transports = new TransportFactory(config.MCP_STDIO_COMMANDS);
  const connections = new McpConnectionManager(logger, transports);
  const serverRepository = new McpServerRepository(prisma);
  const permissions = new PermissionRepository(prisma);
  const messages = new MessageRepository(prisma);
  const runRepository = new RunRepository(prisma);
  const llm = new LlmRegistry(createLlmProviderConfigs(config));

  const servers = new McpServerService({
    repository: serverRepository,
    connections,
    transports,
    events,
    logger,
  });
  const catalog = new ToolCatalogService({
    connections,
    servers: serverRepository,
    permissions,
  });
  const executions = new ExecutionService({
    repository: new ExecutionRepository(prisma),
    connections,
    catalog,
    permissions,
    events,
    logger,
  });
  const workspaces = new WorkspaceService(new WorkspaceRepository(prisma));
  const conversations = new ConversationService({
    conversations: new ConversationRepository(prisma),
    messages,
    runs: runRepository,
    executions,
    workspaces,
    events,
  });
  const runner = new AgentRunner({
    catalog,
    executions,
    messages,
    runs: runRepository,
    events,
    logger,
  });
  const runs = new RunService({
    runner,
    llm,
    conversations,
    messages,
    runs: runRepository,
    executions,
    events,
    logger,
  });
  conversations.setRunControl(runs);

  return {
    events,
    servers,
    catalog,
    executions,
    workspaces,
    conversations,
    runs,
    llm,
    async bootstrap() {
      await runs.recoverInterrupted();
      await servers.bootstrap();
    },
    async shutdown() {
      runs.cancelAll();
      await connections.closeAll();
    },
  };
}

export type Container = ReturnType<typeof createContainer>;
