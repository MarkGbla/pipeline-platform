import type { DbClient } from '../client';
import type { MediaKind } from '../generated/prisma/client';

const select = {
  id: true,
  kind: true,
  caption: true,
  width: true,
  height: true,
  position: true,
  createdAt: true,
} as const;

/** Showcase images and the demo video link. Storage keys never leave the server except through `findForServing`. */
export function createProjectMediaRepository(db: DbClient) {
  return {
    list: (projectId: string) =>
      db.projectMedia.findMany({
        where: { projectId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select,
      }),
    count: (projectId: string) => db.projectMedia.count({ where: { projectId } }),
    create: (d: {
      projectId: string;
      key: string;
      kind: MediaKind;
      caption: string;
      width: number;
      height: number;
      bytes: number;
      position: number;
      createdById: string;
    }) => db.projectMedia.create({ data: d, select }),
    find: (id: string) =>
      db.projectMedia.findUnique({ where: { id }, select: { ...select, projectId: true, key: true } }),
    update: async (
      id: string,
      projectId: string,
      data: { kind?: MediaKind; caption?: string; position?: number },
    ) => (await db.projectMedia.updateMany({ where: { id, projectId }, data })).count === 1,
    delete: (id: string) => db.projectMedia.delete({ where: { id } }),
    /** The storage key, only for media of a public project (state and visibility as in public-project.repository). */
    findForServing: (id: string) =>
      db.projectMedia.findFirst({
        where: { id, project: { state: 'APPROVED', visibility: 'PUBLIC' } },
        select: { key: true },
      }),
    demoVideo: async (projectId: string) =>
      (await db.project.findUnique({ where: { id: projectId }, select: { demoVideoUrl: true } }))
        ?.demoVideoUrl ?? null,
    setDemoVideo: (projectId: string, url: string | null) =>
      db.project.update({
        where: { id: projectId },
        data: { demoVideoUrl: url },
        select: { demoVideoUrl: true },
      }),
  };
}
