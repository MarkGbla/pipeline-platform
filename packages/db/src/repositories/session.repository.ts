import type { DbClient } from '../client';

export function createSessionRepository(db: DbClient) {
  return {
    /** Server-side revocation: deleting the rows invalidates the cookies immediately (database sessions). */
    deleteAllForUser: async (userId: string) => (await db.session.deleteMany({ where: { userId } })).count,
  };
}
export type SessionRepository = ReturnType<typeof createSessionRepository>;
