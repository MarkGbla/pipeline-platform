import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

const repoSelect = {
  id: true,
  githubRepoId: true,
  projectId: true,
  fullName: true,
  defaultBranch: true,
  private: true,
  isPrimary: true,
  lastSyncedCommitSha: true,
  lastSyncedAt: true,
  connectionHealth: true,
  healthReason: true,
  installation: { select: { installationId: true, suspendedAt: true, deletedAt: true } },
} satisfies Prisma.RepositorySelect;

// GitHub ids are stored as BIGINT and exposed as numbers (they fit comfortably below 2^53).
const toRepo = (r: Prisma.RepositoryGetPayload<{ select: typeof repoSelect }>) => ({
  ...r,
  githubRepoId: Number(r.githubRepoId),
  installation: { ...r.installation, installationId: Number(r.installation.installationId) },
});
export type RepositoryRow = ReturnType<typeof toRepo>;

export function createGitHubRepository(db: DbClient) {
  return {
    upsertInstallation: (i: {
      installationId: number;
      accountLogin: string;
      accountType: string;
      suspended: boolean;
    }) =>
      db.gitHubInstallation.upsert({
        where: { installationId: BigInt(i.installationId) },
        create: {
          installationId: BigInt(i.installationId),
          accountLogin: i.accountLogin,
          accountType: i.accountType,
          suspendedAt: i.suspended ? new Date() : null,
        },
        update: { accountLogin: i.accountLogin, accountType: i.accountType, deletedAt: null },
        select: { id: true },
      }),
    setInstallationState: (
      installationId: number,
      data: { suspendedAt?: Date | null; deletedAt?: Date | null },
    ) => db.gitHubInstallation.updateMany({ where: { installationId: BigInt(installationId) }, data }),
    activeInstallations: async () =>
      (
        await db.gitHubInstallation.findMany({
          where: { deletedAt: null, suspendedAt: null },
          select: { installationId: true },
        })
      ).map((i) => Number(i.installationId)),
    linkRepository: (r: {
      githubRepoId: number;
      installationRowId: string;
      projectId: string;
      fullName: string;
      defaultBranch: string;
      private: boolean;
      isPrimary: boolean;
    }) =>
      db.repository.create({ data: { ...r, githubRepoId: BigInt(r.githubRepoId) }, select: { id: true } }),
    findRepositoryByGitHubId: async (githubRepoId: number) => {
      const r = await db.repository.findUnique({
        where: { githubRepoId: BigInt(githubRepoId) },
        select: repoSelect,
      });
      return r && toRepo(r);
    },
    findRepository: async (id: string) => {
      const r = await db.repository.findUnique({ where: { id }, select: repoSelect });
      return r && toRepo(r);
    },
    listForProject: async (projectId: string) =>
      (
        await db.repository.findMany({
          where: { projectId },
          select: repoSelect,
          orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }],
        })
      ).map(toRepo),
    listForInstallation: async (installationId: number) =>
      (
        await db.repository.findMany({
          where: { installation: { installationId: BigInt(installationId) } },
          select: repoSelect,
        })
      ).map(toRepo),
    listHealthy: async () =>
      (
        await db.repository.findMany({
          where: { connectionHealth: 'HEALTHY', project: { state: { notIn: ['ARCHIVED', 'REJECTED'] } } },
          select: repoSelect,
        })
      ).map(toRepo),
    unlink: async (projectId: string, id: string) =>
      (await db.repository.deleteMany({ where: { id, projectId } })).count,
    /** Returns the rows that actually changed health, so callers notify once. */
    markUnhealthy: async (ids: string[], reason: string) => {
      const changed = await db.repository.findMany({
        where: { id: { in: ids }, connectionHealth: 'HEALTHY' },
        select: { id: true, projectId: true },
      });
      await db.repository.updateMany({
        where: { id: { in: ids } },
        data: { connectionHealth: 'UNHEALTHY', healthReason: reason },
      });
      return changed;
    },
    markHealthy: (id: string) =>
      db.repository.update({
        where: { id },
        data: { connectionHealth: 'HEALTHY', healthReason: null },
        select: { id: true },
      }),
    updateRepoMeta: (id: string, data: { fullName?: string; defaultBranch?: string; private?: boolean }) =>
      db.repository.update({ where: { id }, data, select: { id: true } }),
    setActivity: (id: string, activity: Prisma.InputJsonValue, at: Date) =>
      db.repository.update({ where: { id }, data: { activity, activityAt: at }, select: { id: true } }),
    markSynced: (id: string, commitSha: string, at: Date) =>
      db.repository.update({
        where: { id },
        data: { lastSyncedCommitSha: commitSha, lastSyncedAt: at },
        select: { id: true },
      }),
    upsertInventory: (
      repositoryId: string,
      f: {
        path: string;
        sha: string;
        size: number;
        classification: string;
        content: string | null;
        lastSeenCommit: string;
      },
    ) =>
      db.repositoryInventory.upsert({
        where: { repositoryId_path: { repositoryId, path: f.path } },
        create: { repositoryId, ...f },
        update: f,
        select: { id: true },
      }),
    pruneInventory: async (repositoryId: string, keepPaths: string[]) =>
      (await db.repositoryInventory.deleteMany({ where: { repositoryId, path: { notIn: keepPaths } } }))
        .count,
    listInventory: (repositoryId: string) =>
      db.repositoryInventory.findMany({
        where: { repositoryId },
        select: {
          path: true,
          sha: true,
          size: true,
          classification: true,
          lastSeenCommit: true,
          content: true,
        },
        orderBy: { path: 'asc' },
      }),
    inventoryShas: async (repositoryId: string) =>
      new Map(
        (
          await db.repositoryInventory.findMany({
            where: { repositoryId },
            select: { path: true, sha: true },
          })
        ).map((f) => [f.path, f.sha]),
      ),
    /** Returns null for a duplicate delivery (unique on source + delivery id). */
    insertDelivery: async (d: { deliveryId: string; event: string; payload: Prisma.InputJsonValue }) => {
      const rows = await db.$queryRaw<{ id: string }[]>`
        INSERT INTO "WebhookDelivery" (id, source, "deliveryId", event, payload, status, "receivedAt")
        VALUES (uuidv7(), 'github', ${d.deliveryId}, ${d.event}, ${JSON.stringify(d.payload)}::jsonb, 'RECEIVED', now())
        ON CONFLICT (source, "deliveryId") DO NOTHING
        RETURNING id`;
      return rows[0]?.id ?? null;
    },
    findDelivery: (id: string) => db.webhookDelivery.findUnique({ where: { id } }),
    finishDelivery: (id: string, status: 'PROCESSED' | 'FAILED', error?: string) =>
      db.webhookDelivery.update({
        where: { id },
        data: { status, error, processedAt: new Date() },
        select: { id: true },
      }),
  };
}
