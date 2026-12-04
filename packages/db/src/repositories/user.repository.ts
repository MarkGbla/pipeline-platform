import type { DbClient } from '../client';

export function createUserRepository(db: DbClient) {
  return {
    findActorFields: (id: string) =>
      db.user.findUnique({ where: { id }, select: { id: true, platformRoles: true } }),
  };
}
export type UserRepository = ReturnType<typeof createUserRepository>;
