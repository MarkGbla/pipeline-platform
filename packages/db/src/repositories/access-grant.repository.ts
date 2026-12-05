import type { DbClient } from '../client';

export function createAccessGrantRepository(db: DbClient) {
  return {
    create: (g: {
      adminUserId: string;
      targetType: string;
      targetId: string;
      reason: string;
      expiresAt: Date;
    }) => db.adminAccessGrant.create({ data: g, select: { id: true, expiresAt: true } }),
    findLive: (adminUserId: string, targetType: string, targetId: string, now: Date) =>
      db.adminAccessGrant.findFirst({
        where: { adminUserId, targetType, targetId, expiresAt: { gt: now } },
        select: { id: true, expiresAt: true, reason: true },
        orderBy: { expiresAt: 'desc' },
      }),
  };
}
export type AccessGrantRepository = ReturnType<typeof createAccessGrantRepository>;
