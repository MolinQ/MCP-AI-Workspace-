import type { RunStatus } from '@mcp-ai/shared';
import type { Prisma, PrismaClient, Run } from '../../generated/prisma/client.js';

export class RunRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  create(data: Prisma.RunUncheckedCreateInput): Promise<Run> {
    return this.prisma.run.create({ data });
  }

  update(id: string, data: Prisma.RunUncheckedUpdateInput): Promise<Run> {
    return this.prisma.run.update({ where: { id }, data });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.run.findFirst({ where: { id, userId } });
  }

  listByConversation(conversationId: string) {
    return this.prisma.run.findMany({
      where: { conversationId },
      orderBy: { startedAt: 'asc' },
    });
  }

  findActiveByConversation(conversationId: string, statuses: readonly RunStatus[]) {
    return this.prisma.run.findFirst({
      where: { conversationId, status: { in: [...statuses] } },
    });
  }

  async markInterrupted(statuses: readonly RunStatus[]) {
    const result = await this.prisma.run.updateMany({
      where: { status: { in: [...statuses] } },
      data: {
        status: 'interrupted',
        error: 'The run was interrupted because the server restarted',
        finishedAt: new Date(),
      },
    });
    return result.count;
  }
}
