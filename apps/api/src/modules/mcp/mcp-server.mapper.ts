import type { McpServerDto, TransportType } from '@mcp-ai/shared';
import type { McpServer } from '../../generated/prisma/client.js';
import type { ConnectionSnapshot, ServerConfig } from './mcp.types.js';

function toStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

export function toServerConfig(server: McpServer): ServerConfig {
  return {
    id: server.id,
    userId: server.userId,
    name: server.name,
    transport: server.transport as TransportType,
    command: server.command,
    args: server.args,
    env: toStringRecord(server.env),
    url: server.url,
    headers: toStringRecord(server.headers),
  };
}

export function toServerDto(
  server: McpServer,
  snapshot: ConnectionSnapshot,
): McpServerDto {
  const config = toServerConfig(server);
  return {
    id: server.id,
    name: server.name,
    transport: config.transport,
    command: server.command,
    args: server.args,
    env: config.env,
    url: server.url,
    headers: config.headers,
    enabled: server.enabled,
    status: snapshot.status,
    error: snapshot.error,
    capabilities: snapshot.capabilities,
    serverInfo: snapshot.serverInfo,
    instructions: snapshot.instructions,
    toolCount: snapshot.tools.length,
    resourceCount: snapshot.resources.length,
    connectedAt: snapshot.connectedAt?.toISOString() ?? null,
    createdAt: server.createdAt.toISOString(),
  };
}
