import type { FastifyBaseLogger } from 'fastify';
import type { McpServerDto, ServerPayload } from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { EventBus } from '../events/event-bus.js';
import type { McpConnectionManager } from './connection-manager.js';
import { toServerConfig, toServerDto } from './mcp-server.mapper.js';
import type { McpServerRepository } from './mcp-server.repository.js';
import type { TransportFactory } from './transport-factory.js';

export class McpServerService {
  private readonly repository: McpServerRepository;
  private readonly connections: McpConnectionManager;
  private readonly transports: TransportFactory;
  private readonly events: EventBus;
  private readonly logger: FastifyBaseLogger;

  constructor(deps: {
    repository: McpServerRepository;
    connections: McpConnectionManager;
    transports: TransportFactory;
    events: EventBus;
    logger: FastifyBaseLogger;
  }) {
    this.repository = deps.repository;
    this.connections = deps.connections;
    this.transports = deps.transports;
    this.events = deps.events;
    this.logger = deps.logger;

    this.connections.onChange((config) => {
      void this.publish(config.userId, config.id);
    });
  }

  async bootstrap() {
    const servers = await this.repository.listEnabled();
    this.logger.info({ count: servers.length }, 'Connecting MCP servers');
    await Promise.allSettled(
      servers.map((server) => this.connections.connect(toServerConfig(server))),
    );
  }

  async list(userId: string): Promise<McpServerDto[]> {
    const servers = await this.repository.listByUser(userId);
    return servers.map((server) =>
      toServerDto(server, this.connections.snapshot(server.id)),
    );
  }

  async get(userId: string, id: string): Promise<McpServerDto> {
    const server = await this.findOwned(userId, id);
    return toServerDto(server, this.connections.snapshot(server.id));
  }

  async create(userId: string, payload: ServerPayload) {
    this.validate(payload);
    await this.assertNameAvailable(userId, payload.name);
    const server = await this.repository.create(userId, payload);
    if (server.enabled) {
      void this.connections.connect(toServerConfig(server));
    }
    return toServerDto(server, this.connections.snapshot(server.id));
  }

  async update(userId: string, id: string, payload: ServerPayload) {
    this.validate(payload);
    const current = await this.findOwned(userId, id);
    if (current.name !== payload.name) {
      await this.assertNameAvailable(userId, payload.name);
    }
    const server = await this.repository.update(id, payload);
    if (server.enabled) {
      void this.connections.connect(toServerConfig(server));
    } else {
      await this.connections.disconnect(id);
    }
    return toServerDto(server, this.connections.snapshot(server.id));
  }

  async remove(userId: string, id: string) {
    await this.findOwned(userId, id);
    await this.connections.remove(id);
    await this.repository.delete(id);
    this.events.publish(userId, { type: 'server.removed', serverId: id });
  }

  async connect(userId: string, id: string) {
    const server = await this.findOwned(userId, id);
    const enabled = server.enabled
      ? server
      : await this.repository.setEnabled(id, true);
    void this.connections.connect(toServerConfig(enabled));
    return toServerDto(enabled, this.connections.snapshot(id));
  }

  async disconnect(userId: string, id: string) {
    await this.findOwned(userId, id);
    const server = await this.repository.setEnabled(id, false);
    await this.connections.disconnect(id);
    return toServerDto(server, this.connections.snapshot(id));
  }

  async refresh(userId: string, id: string) {
    const server = await this.findOwned(userId, id);
    await this.connections.refresh(id);
    return toServerDto(server, this.connections.snapshot(id));
  }

  async findOwned(userId: string, id: string) {
    const server = await this.repository.findOwned(userId, id);
    if (!server) {
      throw AppError.notFound('MCP server not found');
    }
    return server;
  }

  private validate(payload: ServerPayload) {
    if (payload.transport === 'stdio' && payload.command) {
      this.transports.assertCommandAllowed(payload.command);
    }
  }

  private async assertNameAvailable(userId: string, name: string) {
    if (await this.repository.findByName(userId, name)) {
      throw AppError.conflict('A server with this name already exists', [
        { path: 'name', message: 'This name is already used' },
      ]);
    }
  }

  private async publish(userId: string, serverId: string) {
    const server = await this.repository.findOwned(userId, serverId);
    if (!server) return;
    this.events.publish(userId, {
      type: 'server.updated',
      server: toServerDto(server, this.connections.snapshot(serverId)),
    });
  }
}
