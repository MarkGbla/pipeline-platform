import { ProjectUpdatePostBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Post an update on a public project page (its team only; rate limited per project). */
export const POST = apiHandler({ body: ProjectUpdatePostBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.projectUpdates.post(actor, body.project, { title: body.title, body: body.body }, meta),
}));
