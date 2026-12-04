import type { SdgListResponse } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => {
  const body: SdgListResponse = { items: await services.sdgs.list(actor) };
  return { body };
});
