import { IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner only: the whole project, private data included, to keep or move to another deployment. */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services, meta }) => ({
  raw: JSON.stringify(await services.exports.projectExport(actor, params.id, meta), null, 2),
  headers: {
    'content-type': 'application/json',
    'content-disposition': `attachment; filename="pipeline-project-${params.id}.json"`,
    'cache-control': 'no-store',
  },
}));
