import { TotpCodeBody } from '@pipeline/contracts';
import { apiHandler } from '@/server/apiHandler';

export const runtime = 'nodejs';

/** Admin step-up: a valid TOTP code elevates the current session for 10 minutes. */
export const POST = apiHandler({ body: TotpCodeBody }, async ({ actor, body, services, meta }) => ({
  body: await services.identity.stepUp(actor, body.code, meta),
}));
