import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Right of access and portability: everything Pipeline holds about you, as JSON. */
export const GET = apiHandler({}, async ({ actor, services, meta }) => ({
  raw: JSON.stringify(await services.privacy.exportMine(actor, meta), null, 2),
  headers: {
    'content-type': 'application/json',
    'content-disposition': 'attachment; filename="pipeline-personal-data.json"',
    'cache-control': 'no-store',
  },
}));
