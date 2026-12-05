import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

export type ProfilePatch = Partial<
  Pick<
    Prisma.UserProfileUncheckedCreateInput,
    'displayName' | 'avatarUrl' | 'bio' | 'locale' | 'timezone' | 'showName' | 'showAvatar' | 'showBio'
  >
>;

export function createUserRepository(db: DbClient) {
  return {
    findActorFields: (id: string) =>
      db.user.findUnique({ where: { id }, select: { id: true, platformRoles: true, status: true } }),
    findMe: (id: string) =>
      db.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          status: true,
          platformRoles: true,
          createdAt: true,
          profile: true,
          totp: { select: { confirmedAt: true } },
        },
      }),
    findByEmail: (email: string) =>
      db.user.findUnique({ where: { email }, select: { id: true, email: true } }),
    upsertProfile: (userId: string, patch: ProfilePatch) =>
      db.userProfile.upsert({
        where: { userId },
        create: { userId, ...patch },
        update: { ...patch, revision: { increment: 1 } },
      }),
    setStatus: (id: string, status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_DELETION') =>
      db.user.update({ where: { id }, data: { status, revision: { increment: 1 } }, select: { id: true } }),
    /** Provider names and ids only; OAuth tokens never leave this repository. */
    listAccounts: (userId: string) =>
      db.account.findMany({ where: { userId }, select: { id: true, provider: true, createdAt: true } }),
    // ---- TOTP ----
    findTotp: (userId: string) => db.totpCredential.findUnique({ where: { userId } }),
    upsertPendingTotp: (userId: string, secretEncrypted: string) =>
      db.totpCredential.upsert({
        where: { userId },
        create: { userId, secretEncrypted },
        update: { secretEncrypted, confirmedAt: null, lastUsedStep: null },
      }),
    confirmTotp: (userId: string, at: Date, step: bigint) =>
      db.totpCredential.update({ where: { userId }, data: { confirmedAt: at, lastUsedStep: step } }),
    /** Replay guard: only moves forward, so a code can be used once. */
    useTotpStep: async (userId: string, step: bigint) =>
      (
        await db.totpCredential.updateMany({
          where: { userId, OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }] },
          data: { lastUsedStep: step },
        })
      ).count === 1,
    // ---- privacy requests ----
    createDataRequest: (userId: string, type: 'DELETION' | 'EXPORT', note?: string) =>
      db.dataRequest.create({
        data: { userId, type, note },
        select: { id: true, status: true, createdAt: true },
      }),
    findOpenDataRequest: (userId: string, type: 'DELETION' | 'EXPORT') =>
      db.dataRequest.findFirst({
        where: { userId, type, status: { in: ['OPEN', 'IN_PROGRESS'] } },
        select: { id: true },
      }),
  };
}
export type UserRepository = ReturnType<typeof createUserRepository>;
