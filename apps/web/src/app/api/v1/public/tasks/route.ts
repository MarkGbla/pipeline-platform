import { OpenTasksQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Open tasks on approved public projects. */
export const GET = apiHandler({ query: OpenTasksQuery }, async ({ query, services, meta }) => {
  await services.rateLimits.check('publicSearch', meta.ipHash);
  return {
    body: await services.discovery.list({ ...query, projectSlug: query.project }),
    headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' },
  };
});
