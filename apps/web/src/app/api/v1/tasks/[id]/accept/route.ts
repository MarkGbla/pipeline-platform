import { AcceptWorkBody, IdParams } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Maintainer accepts reviewed work: one verified contribution, then a targeted reassessment. */
export const POST = apiHandler(
  { params: IdParams, body: AcceptWorkBody },
  async ({ actor, params, body, services, meta }) => ({
    body: await services.tasks.transition(actor, params.id, 'ACCEPTED', body.note, meta, {
      contributionType: body.type,
    }),
  }),
);
