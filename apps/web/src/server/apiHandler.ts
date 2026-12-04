import 'server-only';
import { ERROR_KINDS, type ErrorBody } from '@pipeline/contracts';
import { ANONYMOUS, DomainError, type Actor } from '@pipeline/domain';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { auth } from './auth';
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
};
type Result = { status?: number; body?: unknown };

/** Session → Actor. Roles come from the database session, so a role change applies on the next request. */
async function resolveActor(): Promise<Actor> {
  const session = await auth();
  if (!session?.user?.id) return ANONYMOUS;
  return { kind: 'user', userId: session.user.id, platformRoles: session.user.platformRoles };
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
      const actor = await resolveActor();
      const res = await fn({
        req,
        actor,
        params,
        query,
        body,
        services: getContainer().services,
        correlationId,
      });
      const status = res.status ?? 200;
      return status === 204
        ? new NextResponse(null, { status, headers: { 'x-correlation-id': correlationId } })
        : NextResponse.json(res.body ?? null, { status, headers: { 'x-correlation-id': correlationId } });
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
