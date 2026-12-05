import { createHmac, timingSafeEqual } from 'node:crypto';
import { EmailEventBody } from '@pipeline/contracts';
import { getContainer } from '@/server/container';
import { webhookLimit } from '@/server/webhook-limit';

export const runtime = 'nodejs';

/**
 * Bounce and complaint events from the email provider (or a relay in front of it), signed with
 * EMAIL_WEBHOOK_SECRET: `x-pipeline-signature: sha256=<hex HMAC-SHA256 of the raw body>`.
 * shortcut: one generic JSON shape; add a per-provider adapter when the hosted provider's format is fixed.
 */
export async function POST(req: Request) {
  const limited = await webhookLimit(req);
  if (limited) return limited;
  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  const raw = await req.text();
  const given = Buffer.from(req.headers.get('x-pipeline-signature') ?? '');
  const expected = Buffer.from(
    `sha256=${createHmac('sha256', secret ?? '')
      .update(raw)
      .digest('hex')}`,
  );
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected))
    return Response.json({ error: { code: 'webhook.bad_signature' } }, { status: 401 });
  let body;
  try {
    body = EmailEventBody.parse(JSON.parse(raw));
  } catch {
    return Response.json({ error: { code: 'request.invalid_body' } }, { status: 422 });
  }
  await getContainer().services.notifications.recordBounce(body);
  return Response.json({ ok: true });
}
