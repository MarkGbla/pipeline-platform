import { CommentBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Comment on a public project page (signed in, with a public profile; rate limited). */
export const POST = apiHandler({ body: CommentBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.comments.post(actor, body.project, { body: body.body }, meta),
}));
