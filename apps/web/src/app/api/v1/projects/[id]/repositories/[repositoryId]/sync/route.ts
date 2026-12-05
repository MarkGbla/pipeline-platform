import { RepositoryParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ params: RepositoryParams }, async ({ actor, params, services, meta }) => ({
  status: 202,
  body: await services.github.requestSync(actor, params.id, params.repositoryId, meta),
}));
