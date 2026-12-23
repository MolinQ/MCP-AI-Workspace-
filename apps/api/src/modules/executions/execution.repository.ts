import type { ExecutionStatus } from '@mcp-ai/shared';
import type {
  Prisma,
  PrismaClient,
  ToolExecution,
} from '../../generated/prisma/client.js';

const RECENT_LIMIT = 50;

export type CreateExecutionData = Pick<
  Prisma.ToolExecutionUncheckedCreateInput,
  | 'userId'
  | 'serverId'
  | 'serverName'
  | 'toolName'
  | 'arguments'
  | 'status'
  | 'source'
  | 'runId'
  | 'conversationId'
  | 'toolCallId'
  | 'attempt'
  | 'retryOfId'
  | 'approval'
>;

export class ExecutionRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  create(data: CreateExecutionData): Promise<ToolExecution> {
    return this.prisma.toolExecution.create({ data });
  }

  update(
    id: string,
    data: Prisma.ToolExecutionUncheckedUpdateInput,
  ): Promise<ToolExecution> {
    return this.prisma.toolExecution.update({ where: { id }, data });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.toolExecution.findFirst({ where: { id, userId } });
  }

  listForConversation(conversationId: string) {
    return this.prisma.toolExecution.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
  }

  listRecentManual(userId: string) {
    return this.prisma.toolExecution.findMany({
      where: { userId, source: 'manual' },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
    });
  }

  async markInterrupted(statuses: readonly ExecutionStatus[]) {
    const result = await this.prisma.toolExecution.updateMany({
      where: { status: { in: [...statuses] } },
      data: {
        status: 'interrupted',
        error: 'Execution was interrupted because the server restarted',
        finishedAt: new Date(),
      },
    });
    return result.count;
  }
}
