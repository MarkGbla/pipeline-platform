import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Team activity feed (project team only). */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.activity.projectFeed(actor, params.id),
}));
