import { SlugParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';
const CACHE = { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' };

/** Public activity: accepted tasks, assessments, verified contributions (names only when opted in). */
export const GET = apiHandler({ params: SlugParams }, async ({ params, services }) => ({
  headers: CACHE,
  body: await services.activity.publicFeed(params.slug),
}));
