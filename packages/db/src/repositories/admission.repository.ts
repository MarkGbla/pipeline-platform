import type { DbClient } from '../client';
import type { AdmissionDecision, Prisma, ProjectState } from '../generated/prisma/client';

export function createAdmissionRepository(db: DbClient) {
  return {
    createScreeningReport: (r: {
      projectId: string;
      projectRevision: number;
      status: 'COMPLETED' | 'UNAVAILABLE';
      findings?: Prisma.InputJsonValue;
      harmConcern?: boolean;
      agentRunId?: string;
      error?: string;
    }) => db.screeningReport.create({ data: r, select: { id: true, status: true } }),
    latestScreeningReport: (projectId: string) =>
      db.screeningReport.findFirst({ where: { projectId }, orderBy: { createdAt: 'desc' } }),
    createReview: (r: {
      projectId: string;
      screeningReportId?: string;
      reviewerId: string;
      decision: AdmissionDecision;
      rationale?: string;
      evidenceSnapshot: Prisma.InputJsonValue;
    }) => db.admissionReview.create({ data: r, select: { id: true, decision: true, createdAt: true } }),
    listReviews: (projectId: string) =>
      db.admissionReview.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } }),
    /** The admin queue: oldest first, optionally only flagged harm concerns. */
    queue: (f: { states: ProjectState[]; harmOnly?: boolean; olderThan?: Date; limit: number }) =>
      db.project.findMany({
        where: {
          state: { in: f.states },
          submittedAt: f.olderThan ? { lt: f.olderThan } : undefined,
          screeningReports: f.harmOnly ? { some: { harmConcern: true } } : undefined,
        },
        select: {
          id: true,
          slug: true,
          name: true,
          state: true,
          submittedAt: true,
          screeningReports: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, harmConcern: true, createdAt: true },
          },
        },
        orderBy: { submittedAt: 'asc' },
        take: f.limit,
      }),
  };
}
export type AdmissionRepository = ReturnType<typeof createAdmissionRepository>;
