import { EventEmitter } from 'node:events';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  type Resource,
  type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import type { FastifyBaseLogger } from 'fastify';
import { ErrorCode } from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { TransportFactory } from './transport-factory.js';
import {
  DISCONNECTED_SNAPSHOT,
  type Connection,
  type ConnectionSnapshot,
  type ServerConfig,
} from './mcp.types.js';

const CONNECT_TIMEOUT_MS = 30_000;
const LIST_TIMEOUT_MS = 15_000;
const MAX_RECONNECT_ATTEMPTS = 5;
const BASE_RECONNECT_DELAY_MS = 1_000;
const CLIENT_INFO = { name: 'mcp-ai-workspace', version: '1.0.0' };

type ChangeListener = (config: ServerConfig) => void;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function describeError(error: unknown, diagnostics: string | null) {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  const base =
    code === 'ENOENT'
      ? 'Command not found. Check that it is installed and on PATH.'
      : code === 'ECONNREFUSED' || /fetch failed/i.test(message)
        ? 'Server is unreachable. Check the URL and that the server is running.'
        : message;
  return diagnostics ? `${base}\n\n${diagnostics}` : base;
}

export class McpConnectionManager {
  private readonly connections = new Map<string, Connection>();
  private readonly emitter = new EventEmitter().setMaxListeners(0);
  private readonly logger: FastifyBaseLogger;
  private readonly transports: TransportFactory;

  constructor(logger: FastifyBaseLogger, transports: TransportFactory) {
    this.logger = logger;
    this.transports = transports;
  }

  onChange(listener: ChangeListener) {
    this.emitter.on('change', listener);
    return () => {
      this.emitter.off('change', listener);
    };
  }

  snapshot(serverId: string): ConnectionSnapshot {
    const connection = this.connections.get(serverId);
    if (!connection) return DISCONNECTED_SNAPSHOT;
    return {
      status: connection.status,
      error: connection.error,
      capabilities: connection.capabilities,
      serverInfo: connection.serverInfo,
      instructions: connection.instructions,
      tools: connection.tools,
      resources: connection.resources,
      connectedAt: connection.connectedAt,
    };
  }

  connectedServerIds(userId: string) {
    return [...this.connections.values()]
      .filter((c) => c.config.userId === userId && c.status === 'connected')
      .map((c) => c.config.id);
  }

  getClient(serverId: string) {
    const connection = this.connections.get(serverId);
    if (!connection?.client || connection.status !== 'connected') {
      throw new AppError(
        409,
        ErrorCode.Conflict,
        'MCP server is not connected. Reconnect it and try again.',
      );
    }
    return connection.client;
  }

  async connect(config: ServerConfig) {
    const existing = this.connections.get(config.id);
    if (existing) {
      await this.teardown(existing);
    }
    const connection: Connection = {
      ...DISCONNECTED_SNAPSHOT,
      config,
      client: null,
      generation: existing?.generation ?? 0,
      reconnectAttempts: 0,
      reconnectTimer: null,
      status: 'connecting',
    };
    this.connections.set(config.id, connection);
    this.notify(connection);
    await this.establish(connection);
  }

  updateConfig(config: ServerConfig) {
    const connection = this.connections.get(config.id);
    if (connection) {
      connection.config = config;
    }
  }

  async disconnect(serverId: string) {
    const connection = this.connections.get(serverId);
    if (!connection) return;
    await this.teardown(connection);
    Object.assign(connection, DISCONNECTED_SNAPSHOT);
    this.notify(connection);
  }

  async remove(serverId: string) {
    const connection = this.connections.get(serverId);
    if (!connection) return;
    await this.teardown(connection);
    this.connections.delete(serverId);
  }

  async refresh(serverId: string) {
    const connection = this.connections.get(serverId);
    if (!connection?.client) return;
    await this.loadCatalog(connection, connection.client);
    this.notify(connection);
  }

  async closeAll() {
    await Promise.all(
      [...this.connections.values()].map((connection) =>
        this.teardown(connection),
      ),
    );
    this.connections.clear();
  }

  private async establish(connection: Connection) {
    const generation = ++connection.generation;
    let lastError: unknown = null;
    let diagnostics: string | null = null;

    for (const candidate of this.transports.candidates(connection.config)) {
      const client = new Client(CLIENT_INFO, { capabilities: {} });
      try {
        const transport = candidate.create();
        await withTimeout(
          client.connect(transport),
          CONNECT_TIMEOUT_MS,
          `Connection timed out after ${CONNECT_TIMEOUT_MS / 1000}s`,
        );
        if (generation !== connection.generation) {
          await client.close().catch(() => undefined);
          return;
        }
        this.attach(connection, client, generation);
        await this.loadCatalog(connection, client);
        connection.status = 'connected';
        connection.error = null;
        connection.connectedAt = new Date();
        connection.reconnectAttempts = 0;
        this.logger.info(
          { serverId: connection.config.id, transport: candidate.label },
          'MCP server connected',
        );
        this.notify(connection);
        return;
      } catch (error) {
        lastError = error;
        diagnostics = candidate.diagnostics();
        await client.close().catch(() => undefined);
        if (error instanceof AppError) break;
      }
    }

    if (generation !== connection.generation) return;
    connection.client = null;
    connection.status = 'error';
    connection.error = describeError(lastError, diagnostics);
    this.logger.warn(
      { serverId: connection.config.id, error: connection.error },
      'MCP server connection failed',
    );
    this.notify(connection);
    if (connection.reconnectAttempts > 0) {
      this.scheduleReconnect(connection);
    }
  }

  private attach(connection: Connection, client: Client, generation: number) {
    connection.client = client;
    client.onclose = () => {
      if (generation !== connection.generation) return;
      connection.client = null;
      connection.status = 'error';
      connection.error = 'Connection lost';
      this.notify(connection);
      this.scheduleReconnect(connection);
    };
    client.onerror = (error) => {
      this.logger.debug(
        { serverId: connection.config.id, err: error },
        'MCP transport error',
      );
    };
    client.setNotificationHandler(ToolListChangedNotificationSchema, () =>
      this.refresh(connection.config.id),
    );
    client.setNotificationHandler(ResourceListChangedNotificationSchema, () =>
      this.refresh(connection.config.id),
    );
  }

  private scheduleReconnect(connection: Connection) {
    if (connection.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      connection.error = `${connection.error ?? 'Connection lost'}\n\nAutomatic reconnect gave up after ${MAX_RECONNECT_ATTEMPTS} attempts.`;
      this.notify(connection);
      return;
    }
    connection.reconnectAttempts += 1;
    const delay =
      BASE_RECONNECT_DELAY_MS * 2 ** (connection.reconnectAttempts - 1);
    connection.reconnectTimer = setTimeout(() => {
      connection.reconnectTimer = null;
      connection.status = 'connecting';
      this.notify(connection);
      void this.establish(connection);
    }, delay);
  }

  private async loadCatalog(connection: Connection, client: Client) {
    const capabilities = client.getServerCapabilities();
    const version = client.getServerVersion();
    connection.capabilities = {
      tools: Boolean(capabilities?.tools),
      resources: Boolean(capabilities?.resources),
      prompts: Boolean(capabilities?.prompts),
      logging: Boolean(capabilities?.logging),
    };
    connection.serverInfo = version
      ? { name: version.name, version: version.version }
      : null;
    connection.instructions = client.getInstructions() ?? null;
    connection.tools = capabilities?.tools ? await this.listTools(client) : [];
    connection.resources = capabilities?.resources
      ? await this.listResources(client)
      : [];
  }

  private async listTools(client: Client) {
    const tools: Tool[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.listTools({ cursor }, { timeout: LIST_TIMEOUT_MS });
      tools.push(...page.tools);
      cursor = page.nextCursor;
    } while (cursor);
    return tools;
  }

  private async listResources(client: Client) {
    const resources: Resource[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.listResources(
        { cursor },
        { timeout: LIST_TIMEOUT_MS },
      );
      resources.push(...page.resources);
      cursor = page.nextCursor;
    } while (cursor);
    return resources;
  }

  private async teardown(connection: Connection) {
    connection.generation += 1;
    if (connection.reconnectTimer) {
      clearTimeout(connection.reconnectTimer);
      connection.reconnectTimer = null;
    }
    const client = connection.client;
    connection.client = null;
    await client?.close().catch(() => undefined);
  }

  private notify(connection: Connection) {
    this.emitter.emit('change', connection.config);
  }
}
