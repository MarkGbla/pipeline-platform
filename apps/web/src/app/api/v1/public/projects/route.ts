import { PublicProjectsQuery } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';
// Public and identical for everyone: CDN-cacheable for a minute, served stale while revalidating.
const CACHE = { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' };

export const GET = apiHandler({ query: PublicProjectsQuery }, async ({ query, services, meta }) => {
  await services.rateLimits.check('publicSearch', meta.ipHash);
  return {
    headers: CACHE,
    body: await services.publicDiscovery.list({ ...query, sdgId: query.sdg }),
  };
});
