import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ services }) => ({
  body: await services.contributors.listSkills(),
  headers: { 'cache-control': 'public, s-maxage=300' },
}));
