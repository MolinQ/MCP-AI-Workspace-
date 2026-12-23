import type {
  ResourceContentDto,
  ResourceDto,
  ToolDto,
  ToolPolicy,
} from '@mcp-ai/shared';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { AppError } from '../../common/errors/app-error.js';
import type { McpConnectionManager } from '../mcp/connection-manager.js';
import type { McpServerRepository } from '../mcp/mcp-server.repository.js';
import type { PermissionRepository } from './permission.repository.js';

const RESOURCE_READ_TIMEOUT_MS = 30_000;

export interface CatalogTool {
  serverId: string;
  serverName: string;
  tool: Tool;
  policy: ToolPolicy;
}

function toToolDto(entry: CatalogTool): ToolDto {
  const { tool } = entry;
  return {
    serverId: entry.serverId,
    serverName: entry.serverName,
    name: tool.name,
    title: tool.title ?? tool.annotations?.title ?? null,
    description: tool.description ?? null,
    inputSchema: tool.inputSchema as Record<string, unknown>,
    annotations: tool.annotations
      ? {
          readOnlyHint: tool.annotations.readOnlyHint,
          destructiveHint: tool.annotations.destructiveHint,
          idempotentHint: tool.annotations.idempotentHint,
          openWorldHint: tool.annotations.openWorldHint,
        }
      : null,
    policy: entry.policy,
  };
}

export class ToolCatalogService {
  private readonly connections: McpConnectionManager;
  private readonly servers: McpServerRepository;
  private readonly permissions: PermissionRepository;

  constructor(deps: {
    connections: McpConnectionManager;
    servers: McpServerRepository;
    permissions: PermissionRepository;
  }) {
    this.connections = deps.connections;
    this.servers = deps.servers;
    this.permissions = deps.permissions;
  }

  async catalog(userId: string): Promise<CatalogTool[]> {
    const [servers, policies] = await Promise.all([
      this.servers.listByUser(userId),
      this.permissions.policiesFor(userId),
    ]);
    return servers.flatMap((server) =>
      this.connections.snapshot(server.id).tools.map((tool) => ({
        serverId: server.id,
        serverName: server.name,
        tool,
        policy:
          policies.get(this.permissions.key(server.id, tool.name)) ?? 'ask',
      })),
    );
  }

  async listTools(userId: string): Promise<ToolDto[]> {
    return (await this.catalog(userId)).map(toToolDto);
  }

  async findTool(userId: string, serverId: string, toolName: string) {
    const server = await this.servers.findOwned(userId, serverId);
    if (!server) throw AppError.notFound('MCP server not found');
    const tool = this.connections
      .snapshot(serverId)
      .tools.find((candidate) => candidate.name === toolName);
    if (!tool) {
      throw AppError.notFound(
        `Tool "${toolName}" is not available on ${server.name}. The server may be disconnected.`,
      );
    }
    return { server, tool };
  }

  async setPolicy(
    userId: string,
    serverId: string,
    toolName: string,
    policy: ToolPolicy,
  ): Promise<ToolDto> {
    const { server, tool } = await this.findTool(userId, serverId, toolName);
    await this.permissions.setPolicy(userId, serverId, toolName, policy);
    return toToolDto({ serverId, serverName: server.name, tool, policy });
  }

  async setServerPolicy(
    userId: string,
    serverId: string,
    policy: ToolPolicy,
  ): Promise<ToolDto[]> {
    const server = await this.servers.findOwned(userId, serverId);
    if (!server) throw AppError.notFound('MCP server not found');
    const tools = this.connections.snapshot(serverId).tools;
    await Promise.all(
      tools.map((tool) =>
        this.permissions.setPolicy(userId, serverId, tool.name, policy),
      ),
    );
    return tools.map((tool) =>
      toToolDto({ serverId, serverName: server.name, tool, policy }),
    );
  }

  async listResources(userId: string): Promise<ResourceDto[]> {
    const servers = await this.servers.listByUser(userId);
    return servers.flatMap((server) =>
      this.connections.snapshot(server.id).resources.map((resource) => ({
        serverId: server.id,
        serverName: server.name,
        uri: resource.uri,
        name: resource.name,
        title: resource.title ?? null,
        description: resource.description ?? null,
        mimeType: resource.mimeType ?? null,
      })),
    );
  }

  async readResource(
    userId: string,
    serverId: string,
    uri: string,
  ): Promise<ResourceContentDto[]> {
    const server = await this.servers.findOwned(userId, serverId);
    if (!server) throw AppError.notFound('MCP server not found');
    const client = this.connections.getClient(serverId);
    const result = await client.readResource(
      { uri },
      { timeout: RESOURCE_READ_TIMEOUT_MS },
    );
    return result.contents.map((content) => ({
      uri: content.uri,
      mimeType: content.mimeType ?? null,
      text: 'text' in content ? content.text : null,
      blob: 'blob' in content ? content.blob : null,
    }));
  }
}
