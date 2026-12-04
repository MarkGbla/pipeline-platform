import type { DbClient } from '../client';

const sdgSelect = { id: true, code: true, title: true } as const;

export function createSdgRepository(db: DbClient) {
  return {
    list: () => db.sdg.findMany({ select: sdgSelect, orderBy: { id: 'asc' } }),
  };
}
export type SdgRepository = ReturnType<typeof createSdgRepository>;
