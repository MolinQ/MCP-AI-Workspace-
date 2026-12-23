import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';

export class WorkspaceRepository {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  listByUser(userId: string) {
    return this.prisma.workspace.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  countByUser(userId: string) {
    return this.prisma.workspace.count({ where: { userId } });
  }

  findOwned(userId: string, id: string) {
    return this.prisma.workspace.findFirst({ where: { id, userId } });
  }

  create(userId: string, name: string) {
    return this.prisma.workspace.create({ data: { userId, name } });
  }

  ensureDefault(userId: string, name: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      const existing = await tx.workspace.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      });
      return existing.length > 0
        ? existing
        : [await tx.workspace.create({ data: { userId, name } })];
    });
  }

  update(id: string, data: Prisma.WorkspaceUpdateInput) {
    return this.prisma.workspace.update({ where: { id }, data });
  }

  async delete(id: string) {
    await this.prisma.workspace.delete({ where: { id } });
  }
}
