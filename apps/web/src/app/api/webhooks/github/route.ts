import { DomainError } from '@pipeline/domain';
import { NextResponse, type NextRequest } from 'next/server';
import { getContainer } from '@/server/container';
import { webhookLimit } from '@/server/webhook-limit';

export const runtime = 'nodejs';
const MAX_BODY = 5 * 1024 * 1024;

/** GitHub webhooks: HMAC over the raw body, dedupe by delivery id, 202 and process in the worker. */
export async function POST(req: NextRequest) {
  const limited = await webhookLimit(req);
  if (limited) return limited;
  const raw = await req.text();
  if (raw.length > MAX_BODY)
    return NextResponse.json({ error: { code: 'github.payload_too_large' } }, { status: 413 });
  try {
    const r = await getContainer().services.github.receiveWebhook(raw, {
      signature: req.headers.get('x-hub-signature-256'),
      event: req.headers.get('x-github-event'),
      deliveryId: req.headers.get('x-github-delivery'),
    });
    return NextResponse.json(r, { status: 202 });
  } catch (e) {
    if (e instanceof DomainError) {
      const status = e.kind === 'UNAUTHENTICATED' ? 401 : 400;
      return NextResponse.json({ error: { code: e.code } }, { status });
    }
    console.error(JSON.stringify({ level: 'error', route: 'webhooks/github', err: String(e) }));
    return NextResponse.json({ error: { code: 'internal' } }, { status: 500 });
  }
}
