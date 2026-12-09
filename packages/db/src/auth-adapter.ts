import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Adapter } from '@auth/core/adapters';
import type { PrismaClient } from './client';

/** Auth.js storage (users, accounts, database sessions, verification tokens). Lives here because it touches Prisma. */
export function createAuthAdapter(prisma: PrismaClient): Adapter {
  const adapter = PrismaAdapter(prisma as never);
  return {
    ...adapter,
    createUser: (data) => {
      const newUser = { ...data, workspaceTourPending: true };
      return adapter.createUser!(newUser);
    },
  };
}
