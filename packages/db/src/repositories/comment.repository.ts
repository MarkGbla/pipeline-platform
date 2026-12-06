import type { DbClient } from '../client';

/** Only comments the public may see: not removed, by an active account whose public profile isn't hidden. */
const VISIBLE = {
  removedAt: null,
  author: { status: 'ACTIVE', contributorProfile: { is: { hiddenAt: null } } },
} as const;

export function createCommentRepository(db: DbClient) {
  return {
    /** A public project's discussion, newest first (under the comment box), with what the page may show of each author. */
    list: (projectId: string) =>
      db.projectComment.findMany({
        where: { projectId, ...VISIBLE },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 500,
        select: {
          id: true,
          body: true,
          createdAt: true,
          authorUserId: true,
          author: {
            select: {
              image: true,
              profile: { select: { displayName: true, avatarUrl: true, showAvatar: true } },
              contributorProfile: { select: { handle: true, publicFields: true, hiddenAt: true } },
            },
          },
        },
      }),
    create: (c: { projectId: string; authorUserId: string; body: string }) =>
      db.projectComment.create({ data: c, select: { id: true } }),
    findById: (id: string) =>
      db.projectComment.findUnique({
        where: { id },
        include: { project: { select: { id: true, name: true, state: true, visibility: true } } },
      }),
    remove: (id: string, by: 'author' | 'team' | 'moderator', at: Date) =>
      db.projectComment.updateMany({
        where: { id, removedAt: null },
        data: { removedAt: at, removedBy: by },
      }),
    restore: (id: string) =>
      db.projectComment.update({ where: { id }, data: { removedAt: null, removedBy: null } }),
  };
}
export type CommentRepository = ReturnType<typeof createCommentRepository>;
