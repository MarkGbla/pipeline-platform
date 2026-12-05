import { HandleParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: HandleParams }, async ({ params, services }) => ({
  body: await services.contributors.publicPortfolio(params.handle),
  headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' },
}));
