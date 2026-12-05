import type { DbClient } from '../client';
import { Prisma, type ApplicationAnswerState } from '../generated/prisma/client';

type Json = Prisma.InputJsonValue;
const SYSTEM_WRITABLE: ApplicationAnswerState[] = ['MISSING', 'AI_DRAFT'];

export function createApplicationRepository(db: DbClient) {
  const revise = (
    answerId: string,
    value: Json | null,
    state: ApplicationAnswerState,
    actorKind: string,
    actorUserId?: string,
    note?: string,
  ) =>
    db.applicationAnswerRevision.create({
      data: { answerId, value: value ?? undefined, state, actorKind, actorUserId, note },
    });
  return {
    upsertFormVersion: (version: string, questions: Json) =>
      db.applicationFormVersion.upsert({
        where: { version },
        create: { version, questions },
        update: {},
        select: { id: true },
      }),
    /** The draft with its form and answers; created on first use. */
    ensureDraft: async (projectId: string, formVersionId: string) =>
      (await db.applicationDraft.findUnique({ where: { projectId }, select: { id: true } })) ??
      db.applicationDraft.upsert({
        where: { projectId },
        create: { projectId, formVersionId },
        update: {},
        select: { id: true },
      }),
    findDraft: (projectId: string) =>
      db.applicationDraft.findUnique({
        where: { projectId },
        include: { formVersion: true, answers: { orderBy: { questionId: 'asc' } } },
      }),
    findAnswer: (draftId: string, questionId: string) =>
      db.applicationAnswer.findUnique({ where: { draftId_questionId: { draftId, questionId } } }),
    revisions: (answerId: string) =>
      db.applicationAnswerRevision.findMany({
        where: { answerId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),

    /** Owner write (edit, confirm, accept suggestion). Optimistic on `revision` when given; clears any suggestion it resolves. */
    ownerWrite: async (
      draftId: string,
      questionId: string,
      data: {
        value: Json;
        state: 'OWNER_EDITED' | 'OWNER_CONFIRMED';
        userId: string;
        expectedRevision?: number;
        clearSuggestion?: boolean;
        note?: string;
      },
    ) => {
      const cur = await db.applicationAnswer.upsert({
        where: { draftId_questionId: { draftId, questionId } },
        create: { draftId, questionId },
        update: {},
      });
      if (data.expectedRevision !== undefined && cur.revision !== data.expectedRevision) return null;
      const { count } = await db.applicationAnswer.updateMany({
        where: { id: cur.id, revision: cur.revision },
        data: {
          value: data.value,
          state: data.state,
          updatedById: data.userId,
          revision: { increment: 1 },
          ...(data.clearSuggestion ? { suggestedUpdate: Prisma.DbNull } : {}),
        },
      });
      if (count !== 1) return null;
      await revise(cur.id, data.value, data.state, 'user', data.userId, data.note);
      return { revision: cur.revision + 1 };
    },
    clearSuggestion: async (draftId: string, questionId: string) =>
      (
        await db.applicationAnswer.updateMany({
          where: { draftId, questionId, suggestedUpdate: { not: Prisma.DbNull } },
          data: { suggestedUpdate: Prisma.DbNull },
        })
      ).count === 1,

    /**
     * System/agent write. The invariant lives in the WHERE clause: only MISSING or AI_DRAFT answers take the value;
     * an owner-touched answer only gets `suggestedUpdate`, so a race with an owner edit can't overwrite it.
     */
    systemWrite: async (
      draftId: string,
      questionId: string,
      data: { value: Json; sources: Json; actorKind: 'agent' | 'system'; at: Date },
    ) => {
      const cur = await db.applicationAnswer.upsert({
        where: { draftId_questionId: { draftId, questionId } },
        create: { draftId, questionId },
        update: {},
      });
      const { count } = await db.applicationAnswer.updateMany({
        where: { id: cur.id, state: { in: SYSTEM_WRITABLE } },
        data: {
          value: data.value,
          sources: data.sources,
          state: 'AI_DRAFT',
          updatedById: null,
          revision: { increment: 1 },
        },
      });
      if (count === 1) {
        await revise(cur.id, data.value, 'AI_DRAFT', data.actorKind);
        return 'drafted' as const;
      }
      await db.applicationAnswer.updateMany({
        where: { id: cur.id, state: { notIn: SYSTEM_WRITABLE } },
        data: { suggestedUpdate: { value: data.value, sources: data.sources, at: data.at.toISOString() } },
      });
      return 'suggested' as const;
    },
  };
}

export function createExternalApplicationRepository(db: DbClient) {
  return {
    status: (projectId: string) => db.externalApplicationStatus.findUnique({ where: { projectId } }),
    setStatus: (
      projectId: string,
      data: {
        state: Prisma.ExternalApplicationStatusCreateInput['state'];
        submittedOn: Date;
        registryUrl?: string | null;
        note?: string | null;
        updatedById: string;
      },
    ) =>
      db.externalApplicationStatus.upsert({
        where: { projectId },
        create: { projectId, ...data },
        update: data,
      }),
    activeVerification: (projectId: string) =>
      db.registryVerification.findFirst({
        where: { projectId, revokedAt: null },
        orderBy: { verifiedAt: 'desc' },
      }),
    addVerification: (projectId: string, url: string, verifiedById: string) =>
      db.registryVerification.create({ data: { projectId, url, verifiedById }, select: { id: true } }),
    revokeVerification: async (projectId: string, revokedById: string, at: Date) =>
      (
        await db.registryVerification.updateMany({
          where: { projectId, revokedAt: null },
          data: { revokedAt: at, revokedById },
        })
      ).count,
    /** Admin queue: owners who report recognition that nobody has verified yet. */
    pendingRecognition: () =>
      db.externalApplicationStatus.findMany({
        where: {
          state: 'RECOGNIZED_PENDING_VERIFICATION',
          project: { registryVerifications: { none: { revokedAt: null } } },
        },
        include: { project: { select: { id: true, name: true, slug: true } } },
        orderBy: { updatedAt: 'asc' },
        take: 100,
      }),
  };
}
