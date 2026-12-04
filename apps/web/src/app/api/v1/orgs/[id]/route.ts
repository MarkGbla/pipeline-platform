import { IdParams, OrgUpdateBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.organizations.get(actor, params.id),
}));

export const PATCH = apiHandler(
  { params: IdParams, body: OrgUpdateBody },
  async ({ actor, params, body, services, meta }) => {
    const { revision, ...patch } = body;
    await services.organizations.update(actor, params.id, revision, patch, meta);
    return { status: 204 };
  },
);
