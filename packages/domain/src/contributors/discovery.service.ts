import type { OpenTaskFilter, UnitOfWork } from '@pipeline/db';
import type { Actor } from '../shared/actor';
import { matchTask } from './matching';

/** Public task discovery and "Recommended for you" (P2.6). Works the same with AI turned off. */
export function createTaskDiscoveryService({ uow }: { uow: UnitOfWork }) {
  const shape = (t: Awaited<ReturnType<UnitOfWork['read']['contributors']['openTasks']>>[number]) => ({
    id: t.id,
    title: t.title,
    description: t.description.slice(0, 600),
    priority: t.priority,
    skills: t.skills,
    complexity: t.complexity,
    indicators: t.indicators,
    project: { name: t.project.name, slug: t.project.slug, sdgs: t.project.sdgs.map((s) => s.sdgId) },
  });
  return {
    async list(filter: OpenTaskFilter = {}) {
      return (await uow.read.contributors.openTasks(filter)).map(shape);
    },

    /** Top matches for the signed-in contributor; empty without a profile. */
    async recommended(actor: Actor, limit = 10) {
      if (actor.kind !== 'user') return [];
      const profile = await uow.read.contributors.findProfile(actor.userId);
      if (!profile) return [];
      const [tasks, skills, mine] = await Promise.all([
        uow.read.contributors.openTasks(),
        uow.read.contributors.listSkills(),
        uow.read.contributors.myAssignments(actor.userId),
      ]);
      const names = new Map(skills.map((s) => [s.slug, s.name]));
      const requested = new Set(mine.map((a) => a.taskId));
      return tasks
        .filter((t) => !requested.has(t.id))
        .map((t) => ({
          task: shape(t),
          ...matchTask(
            profile,
            {
              title: t.title,
              labels: t.labels,
              skills: t.skills,
              complexity: t.complexity,
              sdgs: t.project.sdgs.map((s) => s.sdgId),
            },
            (s) => names.get(s) ?? s,
          ),
        }))
        .filter((m) => m.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
  };
}
export type TaskDiscoveryService = ReturnType<typeof createTaskDiscoveryService>;
