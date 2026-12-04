import { ProjectCreateBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const GET = apiHandler({}, async ({ actor, services }) => ({
  body: await services.projects.listMine(actor),
}));

export const POST = apiHandler({ body: ProjectCreateBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.projects.createDraft(actor, body, meta),
}));
