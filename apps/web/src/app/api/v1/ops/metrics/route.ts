import { timingSafeEqual } from 'node:crypto';
import { getContainer } from '@/server/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * P4.5: alerting inputs for an external monitor. `Authorization: Bearer $OPS_METRICS_TOKEN`; 404 when the token isn't
 * configured, so the endpoint doesn't exist on deployments that don't use it. `?format=prometheus` for scrapers.
 */
export async function GET(req: Request) {
  const token = process.env.OPS_METRICS_TOKEN;
  const given = Buffer.from(req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '');
  const want = Buffer.from(token ?? '');
  if (!token) return new Response(null, { status: 404 });
  if (given.length !== want.length || !timingSafeEqual(given, want))
    return new Response(null, { status: 401 });

  const budget = Number(process.env.AI_DAILY_TOKEN_BUDGET) || undefined;
  const m = await getContainer().services.jobMonitor.metrics(budget);
  const headers = { 'cache-control': 'no-store' };
  if (new URL(req.url).searchParams.get('format') !== 'prometheus') return Response.json(m, { headers });
  const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  const lines = Object.entries(m)
    .filter(([, v]) => typeof v === 'number')
    .map(([k, v]) => `pipeline_${snake(k)} ${v}`);
  return new Response(`${lines.join('\n')}\n`, {
    headers: { ...headers, 'content-type': 'text/plain; version=0.0.4' },
  });
}
