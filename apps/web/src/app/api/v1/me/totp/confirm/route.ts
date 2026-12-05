import { TotpCodeBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

export const POST = apiHandler({ body: TotpCodeBody }, async ({ actor, body, services, meta }) => {
  await services.identity.confirmTotpEnrollment(actor, body.code, meta);
  return { status: 204 };
});
