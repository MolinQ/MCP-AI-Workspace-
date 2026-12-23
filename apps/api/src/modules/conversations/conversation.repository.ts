import type { PrismaClient } from '../../generated/prisma/client.js';

const PREVIEW_MESSAGE = {
  where: { role: { in: ['user', 'assistant'] }, content: { not: '' } },
  orderBy: { seq: 'desc' as const },
  take: 1,
};

export class ConversationRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  list(workspaceId: string, search?: string) {
    const term = search?.trim();
    return this.prisma.conversation.findMany({
      where: {
        workspaceId,
        ...(term
          ? {
              OR: [
                { title: { contains: term, mode: 'insensitive' } },
                {
                  messages: {
                    some: { content: { contains: term, mode: 'insensitive' } },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: { messages: PREVIEW_MESSAGE },
    });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.conversation.findFirst({
      where: { id, userId },
      include: { messages: PREVIEW_MESSAGE },
    });
  }

  create(userId: string, workspaceId: string, title: string) {
    return this.prisma.conversation.create({
      data: { userId, workspaceId, title },
      include: { messages: PREVIEW_MESSAGE },
    });
  }

  update(id: string, data: { title?: string }) {
    return this.prisma.conversation.update({
      where: { id },
      data: { ...data, updatedAt: new Date() },
      include: { messages: PREVIEW_MESSAGE },
    });
  }

  async delete(id: string) {
    await this.prisma.conversation.delete({ where: { id } });
  }
}
