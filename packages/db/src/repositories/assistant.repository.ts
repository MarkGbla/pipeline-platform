import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

export function createAssistantRepository(db: DbClient) {
  return {
    create: (m: {
      projectId: string;
      userId: string;
      role: 'USER' | 'ASSISTANT';
      content: Prisma.InputJsonValue;
      status?: 'PENDING' | 'DONE';
      expiresAt: Date;
    }) => db.assistantMessage.create({ data: m, select: { id: true } }),
    find: (id: string) => db.assistantMessage.findUnique({ where: { id } }),
    thread: (projectId: string, userId: string, take = 50) =>
      db.assistantMessage
        .findMany({ where: { projectId, userId }, orderBy: { createdAt: 'desc' }, take })
        .then((rows) => rows.reverse()),
    finish: (
      id: string,
      data: { status: 'DONE' | 'FAILED'; content?: Prisma.InputJsonValue; error?: string },
    ) => db.assistantMessage.updateMany({ where: { id, status: 'PENDING' }, data }),
    purgeExpired: (now: Date) => db.assistantMessage.deleteMany({ where: { expiresAt: { lt: now } } }),
  };
}
