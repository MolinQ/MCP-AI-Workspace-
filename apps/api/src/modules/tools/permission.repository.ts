import type { ToolPolicy } from '@mcp-ai/shared';
import type { PrismaClient } from '../../generated/prisma/client.js';

export class PermissionRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async policiesFor(userId: string) {
    const rows = await this.prisma.toolPermission.findMany({ where: { userId } });
    return new Map(
      rows.map((row) => [
        this.key(row.serverId, row.toolName),
        row.policy as ToolPolicy,
      ]),
    );
  }

  async policyFor(serverId: string, toolName: string): Promise<ToolPolicy> {
    const row = await this.prisma.toolPermission.findUnique({
      where: { serverId_toolName: { serverId, toolName } },
    });
    return (row?.policy as ToolPolicy | undefined) ?? 'ask';
  }

  async setPolicy(
    userId: string,
    serverId: string,
    toolName: string,
    policy: ToolPolicy,
  ) {
    if (policy === 'ask') {
      await this.prisma.toolPermission.deleteMany({ where: { serverId, toolName } });
      return;
    }
    await this.prisma.toolPermission.upsert({
      where: { serverId_toolName: { serverId, toolName } },
      update: { policy },
      create: { userId, serverId, toolName, policy },
    });
  }

  key(serverId: string, toolName: string) {
    return `${serverId}::${toolName}`;
  }
}
