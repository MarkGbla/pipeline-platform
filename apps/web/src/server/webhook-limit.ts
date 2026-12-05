import { DomainError } from '@pipeline/domain';
import { getContainer } from './container';
import { hashIp } from './apiHandler';

/** Per-IP flood limit for signed callbacks (P4.1, T13). Returns a 429 response, or null to go on. */
export async function webhookLimit(req: Request): Promise<Response | null> {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  try {
    await getContainer().services.rateLimits.check('webhookIp', ip ? hashIp(ip) : undefined);
    return null;
  } catch (e) {
    if (e instanceof DomainError && e.kind === 'RATE_LIMITED')
      return Response.json({ error: { code: e.code } }, { status: 429, headers: { 'retry-after': '60' } });
    throw e;
  }
}
