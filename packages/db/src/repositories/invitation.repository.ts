import type { DbClient } from '../client';
import type { InvitationTarget } from '../generated/prisma/client';

export function createInvitationRepository(db: DbClient) {
  return {
    create: (i: {
      targetType: InvitationTarget;
      targetId: string;
      email: string;
      role: string;
      tokenHash: string;
      invitedById: string;
      expiresAt: Date;
    }) => db.invitation.create({ data: i, select: { id: true, email: true, role: true, expiresAt: true } }),
    findByTokenHash: (tokenHash: string) => db.invitation.findUnique({ where: { tokenHash } }),
    /** Single use: only an open invitation can be accepted. */
    accept: async (id: string, userId: string, at: Date) =>
      (
        await db.invitation.updateMany({
          where: { id, acceptedAt: null, revokedAt: null, expiresAt: { gt: at } },
          data: { acceptedAt: at, acceptedBy: userId },
        })
      ).count === 1,
    revoke: async (id: string, targetType: InvitationTarget, targetId: string, at: Date) =>
      (
        await db.invitation.updateMany({
          where: { id, targetType, targetId, acceptedAt: null, revokedAt: null },
          data: { revokedAt: at },
        })
      ).count,
    listOpen: (targetType: InvitationTarget, targetId: string, now: Date) =>
      db.invitation.findMany({
        where: { targetType, targetId, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
      }),
  };
}
export type InvitationRepository = ReturnType<typeof createInvitationRepository>;
