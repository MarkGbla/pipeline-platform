import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/prisma/client';

export type DbClient = PrismaClient | Prisma.TransactionClient;
export { PrismaClient };

/** Only the composition roots (apps/*\/container.ts) and tests call this. */
export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
