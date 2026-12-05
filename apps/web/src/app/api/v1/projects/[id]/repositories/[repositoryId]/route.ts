import { RepositoryParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const DELETE = apiHandler({ params: RepositoryParams }, async ({ actor, params, services, meta }) => {
  await services.github.unlink(actor, params.id, params.repositoryId, meta);
  return { status: 204 };
});
