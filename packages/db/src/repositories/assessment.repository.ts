import type { DbClient } from '../client';
import type { Prisma } from '../generated/prisma/client';

type Status = 'NOT_ASSESSED' | 'NOT_MET' | 'PARTIAL' | 'MET' | 'HUMAN_VERIFICATION_REQUIRED';
type Validity = 'CURRENT' | 'STALE' | 'SUPERSEDED' | 'INVALIDATED';

export type NewEvidence = {
  projectId: string;
  sourceType: 'REPO_FILE' | 'ATTESTATION' | 'MANUAL_UPLOAD' | 'URL' | 'GITHUB_ACTIVITY' | 'PROJECT_PROFILE';
  ref: string;
  commitSha?: string | null;
  path?: string | null;
  lineStart?: number | null;
  lineEnd?: number | null;
  sha?: string | null;
  excerpt?: string | null;
  visibility?: 'PUBLIC' | 'PRIVATE';
};

export type NewRuleResult = {
  ruleId: string;
  indicator: string;
  ruleType: string;
  mandatory: boolean;
  status: Status;
  applicability: 'APPLICABLE' | 'NOT_APPLICABLE';
  applicabilityRationale?: string | null;
  confidence?: string | null;
  findings?: string | null;
  gaps: string[];
  recommendedActions: string[];
  evidenceFingerprint: string;
  overrideId?: string | null;
  evidenceIds: string[];
};

const runDetail = {
  indicators: { orderBy: { indicator: 'asc' } },
  rules: {
    orderBy: { ruleId: 'asc' },
    include: { evidence: { include: { evidence: true } } },
  },
} satisfies Prisma.AssessmentRunInclude;

export function createAssessmentRepository(db: DbClient) {
  return {
    createRun: (r: {
      projectId: string;
      standardVersion: string;
      assessorVersion: string;
      trigger: string;
      targetRules?: string[];
      notBefore?: Date;
    }) => db.assessmentRun.create({ data: r, select: { id: true } }),
    /** The project's pending run, if any (at most one is kept queued; later changes merge into it). */
    queuedRun: (projectId: string) =>
      db.assessmentRun.findFirst({ where: { projectId, status: 'QUEUED' }, orderBy: { createdAt: 'desc' } }),
    hasRunning: async (projectId: string, exceptId?: string) =>
      (await db.assessmentRun.count({ where: { projectId, status: 'RUNNING', id: { not: exceptId } } })) > 0,
    updateQueued: (id: string, data: { targetRules?: string[]; notBefore?: Date | null }) =>
      db.assessmentRun.updateMany({ where: { id, status: 'QUEUED' }, data }),
    findRun: (id: string) => db.assessmentRun.findUnique({ where: { id } }),
    latestRun: (projectId: string) =>
      db.assessmentRun.findFirst({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
    countRunsSince: (projectId: string, since: Date, triggers: string[]) =>
      db.assessmentRun.count({ where: { projectId, createdAt: { gte: since }, trigger: { in: triggers } } }),
    markRunning: (id: string, at: Date) =>
      db.assessmentRun.updateMany({
        where: { id, status: 'QUEUED' },
        data: { status: 'RUNNING', startedAt: at },
      }),
    failRun: (id: string, error: string, at: Date) =>
      db.assessmentRun.update({
        where: { id },
        data: { status: 'FAILED', error: error.slice(0, 2000), completedAt: at },
        select: { id: true },
      }),
    async saveResults(
      runId: string,
      indicators: { indicator: string; status: Status; isMetCounted: boolean }[],
      rules: NewRuleResult[],
    ) {
      await db.indicatorResult.createMany({ data: indicators.map((i) => ({ ...i, runId })) });
      for (const { evidenceIds, ...r } of rules) {
        await db.ruleResult.create({
          data: { ...r, runId, evidence: { create: evidenceIds.map((evidenceId) => ({ evidenceId })) } },
          select: { id: true },
        });
      }
    },
    completeRun: (
      id: string,
      d: {
        commitSha: string | null;
        metCount: number;
        readiness: number;
        aiAvailable: boolean;
        completedAt: Date;
      },
    ) =>
      db.assessmentRun.update({ where: { id }, data: { ...d, status: 'COMPLETED' }, select: { id: true } }),
    /** Stale-write guard: becomes current only if no newer run has completed. Call inside a transaction. */
    async promoteIfLatest(runId: string, projectId: string, createdAt: Date) {
      await db.$queryRaw`SELECT id FROM "Project" WHERE id = ${projectId}::uuid FOR UPDATE`;
      const newer = await db.assessmentRun.count({
        where: { projectId, status: 'COMPLETED', createdAt: { gt: createdAt } },
      });
      if (newer > 0) return false;
      await db.assessmentRun.updateMany({
        where: { projectId, isCurrent: true },
        data: { isCurrent: false },
      });
      await db.assessmentRun.update({ where: { id: runId }, data: { isCurrent: true } });
      return true;
    },
    currentRun: (projectId: string) =>
      db.assessmentRun.findFirst({ where: { projectId, isCurrent: true }, include: runDetail }),
    runDetail: (id: string) => db.assessmentRun.findUnique({ where: { id }, include: runDetail }),
    previousCompleted: (projectId: string, before: Date) =>
      db.assessmentRun.findFirst({
        where: { projectId, status: 'COMPLETED', createdAt: { lt: before } },
        orderBy: { createdAt: 'desc' },
        include: runDetail,
      }),
    listRuns: (projectId: string, limit = 20) =>
      db.assessmentRun.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          status: true,
          trigger: true,
          commitSha: true,
          readiness: true,
          metCount: true,
          isCurrent: true,
          createdAt: true,
          completedAt: true,
          error: true,
        },
      }),
    // ---- evidence ----
    currentEvidence: (projectId: string) =>
      db.evidence.findMany({ where: { projectId, validity: 'CURRENT' } }),
    createEvidence: (e: NewEvidence) => db.evidence.create({ data: e, select: { id: true } }),
    setValidity: (ids: string[], validity: Validity) =>
      ids.length
        ? db.evidence.updateMany({ where: { id: { in: ids } }, data: { validity } })
        : Promise.resolve({ count: 0 }),
    findEvidence: (projectId: string, ids: string[]) =>
      db.evidence.findMany({ where: { projectId, id: { in: ids } } }),
    // ---- overrides ----
    activeOverrides: (projectId: string) =>
      db.humanOverride.findMany({
        where: { projectId, challengedByRunId: null },
        orderBy: { createdAt: 'desc' },
      }),
    overrideHistory: (projectId: string) =>
      db.humanOverride.findMany({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
    createOverride: (o: {
      projectId: string;
      ruleId: string;
      status: Status;
      rationale: string;
      evidenceIds: string[];
      evidenceFingerprint: string;
      actorUserId: string;
    }) => db.humanOverride.create({ data: o, select: { id: true } }),
    challengeOverride: (id: string, runId: string) =>
      db.humanOverride.update({ where: { id }, data: { challengedByRunId: runId }, select: { id: true } }),
    findRuleResult: (id: string) =>
      db.ruleResult.findUnique({
        where: { id },
        include: { run: { select: { projectId: true, isCurrent: true } } },
      }),
    applyOverrideToResult: (id: string, status: Status, overrideId: string) =>
      db.ruleResult.update({ where: { id }, data: { status, overrideId }, select: { id: true } }),
    // ---- attestation answers ----
    listAnswers: (projectId: string) =>
      db.attestationAnswer.findMany({ where: { projectId }, orderBy: { questionId: 'asc' } }),
    upsertAnswer: (
      projectId: string,
      questionId: string,
      value: Prisma.InputJsonValue,
      userId: string,
      at: Date,
    ) =>
      db.attestationAnswer.upsert({
        where: { projectId_questionId: { projectId, questionId } },
        create: { projectId, questionId, value, answeredById: userId, answeredAt: at },
        // A changed answer needs fresh verification.
        update: { value, answeredById: userId, answeredAt: at, verifiedById: null, verifiedAt: null },
        select: { id: true },
      }),
    verifyAnswer: async (projectId: string, questionId: string, userId: string, at: Date) =>
      (
        await db.attestationAnswer.updateMany({
          where: { projectId, questionId },
          data: { verifiedById: userId, verifiedAt: at },
        })
      ).count,
  };
}
export type AssessmentRepository = ReturnType<typeof createAssessmentRepository>;
