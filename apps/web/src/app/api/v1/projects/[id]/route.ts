import { IdParams, ProjectUpdateBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Owner view (drafts included). Non-members get 404. */
export const GET = apiHandler({ params: IdParams }, async ({ actor, params, services }) => ({
  body: await services.projects.getForOwner(actor, params.id),
}));

export const PATCH = apiHandler(
  { params: IdParams, body: ProjectUpdateBody },
  async ({ actor, params, body, services, meta }) => {
    const { revision, ...patch } = body;
    return { body: await services.projects.updateDraft(actor, params.id, revision, patch, meta) };
  },
);
