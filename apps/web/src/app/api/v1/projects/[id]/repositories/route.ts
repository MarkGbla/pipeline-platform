import { IdParams, LinkRepositoriesBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.github.listRepositories(actor, params.id),
}));

export const POST = apiHandler(
  { params: IdParams, body: LinkRepositoriesBody },
  async ({ actor, params, body, services, meta }) => ({
    status: 201,
    body: await services.github.linkRepositories(
      actor,
      params.id,
      body.linkToken,
      body.repoIds,
      body.primaryRepoId,
      meta,
    ),
  }),
);
