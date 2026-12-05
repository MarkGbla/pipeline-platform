import { ConflictError, NotFoundError } from '@pipeline/domain';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('server-only', () => ({}));
vi.mock('./container', () => ({
  getContainer: () => ({
    services: {
      sdgs: { list: async () => [{ id: 1, code: 'SDG1', title: 'No Poverty' }] },
      identity: { actorForSessionToken: async () => ({ kind: 'anonymous' }) },
    },
  }),
}));
const { apiHandler } = await import('./apiHandler');
const { GET } = await import('../app/api/v1/sdgs/route');

const call = (h: ReturnType<typeof apiHandler>, url = 'http://t/x', init?: RequestInit, params = {}) =>
  h(new NextRequest(url, init as never), { params: Promise.resolve(params) });

describe('apiHandler', () => {
  it('serves the reference slice with a correlation id', async () => {
    const res = await call(GET, 'http://t/api/v1/sdgs', { headers: { 'x-correlation-id': 'c-1' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-correlation-id')).toBe('c-1');
    expect(await res.json()).toEqual({ items: [{ id: 1, code: 'SDG1', title: 'No Poverty' }] });
  });

  it('maps DomainErrors to stable codes and statuses', async () => {
    const nf = await call(
      apiHandler({}, async () => {
        throw new NotFoundError('project.not_found');
      }),
    );
    expect(nf.status).toBe(404);
    expect(await nf.json()).toEqual({ error: { code: 'project.not_found', message: 'project.not_found' } });
    const cf = await call(
      apiHandler({}, async () => {
        throw new ConflictError('project.state_changed');
      }),
    );
    expect(cf.status).toBe(409);
  });

  it('rejects invalid input with 422 before calling the service', async () => {
    const svc = vi.fn();
    const h = apiHandler({ body: z.object({ name: z.string().min(1) }) }, async () => {
      svc();
      return {};
    });
    const res = await call(h, 'http://t/x', { method: 'POST', body: JSON.stringify({ name: '' }) });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe('request.invalid_body');
    expect(svc).not.toHaveBeenCalled();
  });

  it('hides internals of unexpected errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await call(
      apiHandler({}, async () => {
        throw new Error('db password leaked');
      }),
    );
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('password');
  });
});
