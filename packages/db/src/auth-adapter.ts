import { PrismaAdapter } from '@auth/prisma-adapter';
import type { Adapter } from '@auth/core/adapters';
import type { PrismaClient } from './client';

/** Auth.js storage (users, accounts, database sessions, verification tokens). Lives here because it touches Prisma. */
export const createAuthAdapter = (prisma: PrismaClient): Adapter => PrismaAdapter(prisma as never);
