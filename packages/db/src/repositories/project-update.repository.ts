import type { DbClient } from '../client';

export function createProjectUpdateRepository(db: DbClient) {
  return {
    /** A project's updates, newest first. Only what the public page shows: never who wrote them. */
    list: (projectId: string) =>
      db.projectUpdate.findMany({
        where: { projectId, removedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 50,
        select: { id: true, title: true, body: true, createdAt: true },
      }),
    create: (u: { projectId: string; authorUserId: string; title: string; body: string }) =>
      db.projectUpdate.create({ data: u, select: { id: true } }),
    findById: (id: string) =>
      db.projectUpdate.findUnique({ where: { id }, select: { id: true, projectId: true, removedAt: true } }),
    remove: (id: string, at: Date) =>
      db.projectUpdate.updateMany({ where: { id, removedAt: null }, data: { removedAt: at } }),
  };
}
export type ProjectUpdateRepository = ReturnType<typeof createProjectUpdateRepository>;
