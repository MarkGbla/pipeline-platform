import type { UnitOfWork } from '@pipeline/db';
import type { SdgDto } from '@pipeline/contracts';
import type { Actor } from '../shared/actor';

export function createSdgService({ uow }: { uow: Pick<UnitOfWork, 'read'> }) {
  return {
    /** Public reference data: any actor, including anonymous, may list SDGs. */
    async list(_actor: Actor): Promise<SdgDto[]> {
      return uow.read.sdgs.list();
    },
  };
}
export type SdgService = ReturnType<typeof createSdgService>;
