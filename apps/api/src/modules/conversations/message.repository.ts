import type {
  Prisma,
  PrismaClient,
  Message,
} from '../../generated/prisma/client.js';

export class MessageRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  create(data: Prisma.MessageUncheckedCreateInput): Promise<Message> {
    return this.prisma.message.create({ data });
  }

  update(id: string, data: Prisma.MessageUncheckedUpdateInput): Promise<Message> {
    return this.prisma.message.update({ where: { id }, data });
  }

  listByConversation(conversationId: string) {
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { seq: 'asc' },
    });
  }

  countUserMessages(conversationId: string) {
    return this.prisma.message.count({ where: { conversationId, role: 'user' } });
  }

  async markInterrupted() {
    const result = await this.prisma.message.updateMany({
      where: { status: 'streaming' },
      data: { status: 'interrupted' },
    });
    return result.count;
  }
}
