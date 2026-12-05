import { AccessGrantBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Time-boxed, reasoned admin access to a private record. Requires step-up; audited. */
export const POST = apiHandler({ body: AccessGrantBody }, async ({ actor, body, services, meta }) => ({
  status: 201,
  body: await services.access.grant(
    actor,
    { type: body.targetType, id: body.targetId },
    body.reason,
    body.minutes,
    meta,
  ),
}));
