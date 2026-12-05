import type { DbClient } from '../client';
import type { Prisma, TaskPriority, TaskSource, TaskState } from '../generated/prisma/client';

export type NewTask = {
  projectId: string;
  title: string;
  description?: string;
  guidance?: Prisma.InputJsonValue;
  state: TaskState;
  priority?: TaskPriority;
  labels?: string[];
  skills?: string[];
  complexity?: number | null;
  source: TaskSource;
  dedupeHash?: string;
  createdByUserId?: string;
  rules: { ruleId: string; indicator: string }[];
};
export type TaskFilter = { state?: TaskState; indicator?: string; priority?: TaskPriority; skill?: string };
// shortcut: Task.dependsOn exists in the schema but isn't editable yet (ids would need same-project checks); expose it with the dependency UI.
export type TaskEditable = Partial<
  Pick<NewTask, 'title' | 'description' | 'priority' | 'labels' | 'skills' | 'complexity'>
>;

const detail = {
  indicators: { orderBy: { ruleId: 'asc' } },
  events: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.TaskInclude;

export function createTaskRepository(db: DbClient) {
  return {
    /** Insert unless the same (project, dedupeHash) exists. Returns null for a duplicate. */
    async create({ rules, ...t }: NewTask) {
      if (t.dedupeHash) {
        const dup = await db.task.findUnique({
          where: { projectId_dedupeHash: { projectId: t.projectId, dedupeHash: t.dedupeHash } },
          select: { id: true },
        });
        if (dup) return null;
      }
      return db.task.create({
        data: { ...t, indicators: { create: rules } },
        select: { id: true },
      });
    },
    find: (id: string) => db.task.findUnique({ where: { id }, include: detail }),
    byIds: (ids: string[]) =>
      db.task.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          title: true,
          state: true,
          githubPrNumbers: true,
          project: { select: { name: true, slug: true } },
        },
      }),
    list: (projectId: string, f: TaskFilter = {}) =>
      db.task.findMany({
        where: {
          projectId,
          duplicateOfId: null,
          state: f.state,
          priority: f.priority,
          skills: f.skill ? { has: f.skill } : undefined,
          indicators: f.indicator ? { some: { indicator: f.indicator } } : undefined,
        },
        include: { indicators: { orderBy: { ruleId: 'asc' } } },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        take: 500,
      }),
    /** Rule ids that already have a task still in play (not closed and not a merged duplicate). */
    async activeRuleIds(projectId: string) {
      const rows = await db.taskIndicator.findMany({
        where: { task: { projectId, duplicateOfId: null, state: { notIn: ['CLOSED'] } } },
        select: { ruleId: true },
      });
      return new Set(rows.map((r) => r.ruleId));
    },
    /** Optimistic: applies only to the revision the caller read. */
    update: (id: string, revision: number, data: TaskEditable) =>
      db.task.updateMany({ where: { id, revision }, data: { ...data, revision: { increment: 1 } } }),
    setState: (id: string, from: TaskState, to: TaskState, extra: { duplicateOfId?: string } = {}) =>
      db.task.updateMany({
        where: { id, state: from },
        data: { state: to, ...extra, revision: { increment: 1 } },
      }),
    async setRules(id: string, rules: { ruleId: string; indicator: string }[]) {
      await db.taskIndicator.deleteMany({ where: { taskId: id } });
      await db.taskIndicator.createMany({
        data: rules.map((r) => ({ taskId: id, ...r })),
        skipDuplicates: true,
      });
    },
    addRules: (id: string, rules: { ruleId: string; indicator: string }[]) =>
      db.taskIndicator.createMany({ data: rules.map((r) => ({ taskId: id, ...r })), skipDuplicates: true }),
    findByIssue: (repositoryId: string, issueNumber: number) =>
      db.task.findFirst({ where: { githubIssueRepositoryId: repositoryId, githubIssueNumber: issueNumber } }),
    setIssue: (id: string, repositoryId: string, issueNumber: number) =>
      db.task.updateMany({
        where: { id, githubIssueNumber: null },
        data: { githubIssueRepositoryId: repositoryId, githubIssueNumber: issueNumber },
      }),
    async addPr(id: string, prNumber: number) {
      const t = await db.task.findUnique({ where: { id }, select: { githubPrNumbers: true } });
      if (!t || t.githubPrNumbers.includes(prNumber)) return false;
      await db.task.update({ where: { id }, data: { githubPrNumbers: { push: prNumber } } });
      return true;
    },
    getSetting: (projectId: string) => db.projectSetting.findUnique({ where: { projectId } }),
    setIssuePublishing: (projectId: string, by: string | null, at: Date | null) =>
      db.projectSetting.upsert({
        where: { projectId },
        create: { projectId, issuePublishingAuthorizedAt: at, issuePublishingAuthorizedById: by },
        update: { issuePublishingAuthorizedAt: at, issuePublishingAuthorizedById: by },
      }),
    addEvent: (e: {
      taskId: string;
      actorUserId?: string;
      kind: string;
      fromState?: TaskState;
      toState?: TaskState;
      note?: string;
    }) => db.taskEvent.create({ data: e, select: { id: true } }),
  };
}
