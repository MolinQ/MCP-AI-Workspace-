import type { ServerPayload } from '@mcp-ai/shared';
import type { McpServer, PrismaClient } from '../../generated/prisma/client.js';

export class McpServerRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  listByUser(userId: string) {
    return this.prisma.mcpServer.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  listEnabled() {
    return this.prisma.mcpServer.findMany({ where: { enabled: true } });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.mcpServer.findFirst({ where: { id, userId } });
  }

  findByName(userId: string, name: string) {
    return this.prisma.mcpServer.findUnique({
      where: { userId_name: { userId, name } },
    });
  }

  create(userId: string, data: ServerPayload): Promise<McpServer> {
    return this.prisma.mcpServer.create({
      data: { ...this.toColumns(data), userId },
    });
  }

  update(id: string, data: ServerPayload): Promise<McpServer> {
    return this.prisma.mcpServer.update({
      where: { id },
      data: this.toColumns(data),
    });
  }

  setEnabled(id: string, enabled: boolean) {
    return this.prisma.mcpServer.update({ where: { id }, data: { enabled } });
  }

  async delete(id: string) {
    await this.prisma.mcpServer.delete({ where: { id } });
  }

  private toColumns(data: ServerPayload) {
    const isStdio = data.transport === 'stdio';
    return {
      name: data.name,
      transport: data.transport,
      command: isStdio ? (data.command ?? null) : null,
      args: isStdio ? data.args : [],
      env: isStdio ? data.env : {},
      url: isStdio ? null : (data.url ?? null),
      headers: isStdio ? {} : data.headers,
      enabled: data.enabled,
    };
  }
}
