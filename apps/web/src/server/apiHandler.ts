import 'server-only';
import { ERROR_KINDS, type ErrorBody } from '@pipeline/contracts';
import { DomainError, type Actor, type RequestMeta } from '@pipeline/domain';
import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getContainer, type Container } from './container';

type Schemas<P, Q, B> = { params?: z.ZodType<P>; query?: z.ZodType<Q>; body?: z.ZodType<B> };
type Ctx<P, Q, B> = {
  req: NextRequest;
  actor: Actor;
  params: P;
  query: Q;
  body: B;
  services: Container['services'];
  correlationId: string;
  meta: RequestMeta;
};
/** `raw`: send this text as-is (downloads) instead of JSON; set the content type in `headers`. */
type Result = { status?: number; body?: unknown; raw?: string; headers?: Record<string, string> };

// Auth.js database-session cookie (the `__Host-` name is used on HTTPS, see auth.ts).
const SESSION_COOKIES = ['__Host-authjs.session-token', 'authjs.session-token'];

/** Session cookie → Actor, re-read from the database on every request (revocation, roles, step-up, suspension). */
const resolveActor = (req: NextRequest): Promise<Actor> =>
  getContainer().services.identity.actorForSessionToken(
    SESSION_COOKIES.map((n) => req.cookies.get(n)?.value).find(Boolean),
  );

/** IPs are only ever stored as a keyed hash (audit, rate limits). */
export const hashIp = (ip: string) =>
  createHash('sha256')
    .update(`${process.env.AUTH_SECRET ?? ''}:${ip}`)
    .digest('hex')
    .slice(0, 32);

/** Audit metadata. */
function requestMeta(req: NextRequest, correlationId: string): RequestMeta {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip') ?? undefined;
  return {
    correlationId,
    ipHash: ip ? hashIp(ip) : undefined,
    userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? undefined,
  };
}

const errorResponse = (
  status: number,
  code: string,
  message: string,
  correlationId: string,
  details?: unknown,
) =>
  NextResponse.json<ErrorBody>(
    { error: { code, message, ...(details ? { details } : {}) } },
    {
      status,
      headers: { 'x-correlation-id': correlationId },
    },
  );

/**
 * Wraps a route handler: builds the Actor, parses params/query/body with Zod, calls one service method, and
 * maps DomainErrors to `{ error: { code, message } }` with a stable status. Unknown errors become a 500
 * without internals.
 */
export function apiHandler<P = unknown, Q = unknown, B = unknown>(
  schemas: Schemas<P, Q, B>,
  fn: (ctx: Ctx<P, Q, B>) => Promise<Result>,
) {
  return async (req: NextRequest, route: { params: Promise<unknown> }): Promise<NextResponse> => {
    const correlationId = req.headers.get('x-correlation-id') ?? crypto.randomUUID();
    try {
      const parse = <T>(schema: z.ZodType<T> | undefined, value: unknown, where: string): T => {
        if (!schema) return value as T;
        const r = schema.safeParse(value);
        if (!r.success)
          throw new DomainError(
            'VALIDATION',
            `request.invalid_${where}`,
            `Invalid ${where}`,
            z.treeifyError(r.error),
          );
        return r.data;
      };
      const params = parse(schemas.params, await route.params, 'params');
      const query = parse(schemas.query, Object.fromEntries(req.nextUrl.searchParams), 'query');
      const body = schemas.body
        ? parse(schemas.body, await req.json().catch(() => undefined), 'body')
        : (undefined as B);
      const actor = await resolveActor(req);
      const res = await fn({
        req,
        actor,
        params,
        query,
        body,
        services: getContainer().services,
        correlationId,
        meta: requestMeta(req, correlationId),
      });
      const status = res.status ?? 200;
      if (res.raw !== undefined)
        return new NextResponse(res.raw, {
          status,
          headers: { ...res.headers, 'x-correlation-id': correlationId },
        });
      return status === 204
        ? new NextResponse(null, { status, headers: { 'x-correlation-id': correlationId } })
        : NextResponse.json(res.body ?? null, {
            status,
            headers: { ...res.headers, 'x-correlation-id': correlationId },
          });
    } catch (e) {
      if (e instanceof DomainError)
        return errorResponse(ERROR_KINDS[e.kind], e.code, e.message, correlationId, e.details);
      console.error(
        JSON.stringify({ level: 'error', correlationId, err: String(e), stack: (e as Error)?.stack }),
      );
      return errorResponse(500, 'internal', 'Internal error', correlationId);
    }
  };
}
