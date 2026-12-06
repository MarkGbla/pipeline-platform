import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Remove a comment: its author, or the project's team. */
export const DELETE = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  body: await services.comments.remove(actor, params.id, meta),
}));
