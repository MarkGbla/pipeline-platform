import { describe, expect, it, vi } from 'vitest';
import { ANONYMOUS, type Actor } from '../shared/actor';
import { ConflictError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { createSummaryService } from './summary.service';

const owner: Actor = { kind: 'user', userId: 'u1', platformRoles: [] };
const stranger: Actor = { kind: 'user', userId: 'u2', platformRoles: [] };

function fakeUow(job: Record<string, unknown> | null = null) {
  const jobs = {
    create: vi.fn(async () => ({ id: 'j1' })),
    findById: vi.fn(async () => job),
    markRunning: vi.fn(async () => true),
    finish: vi.fn(async () => true),
  };
  const outbox = { add: vi.fn(async () => ({ id: 'o1' })) };
  const audit = { record: vi.fn(async () => ({ id: 'a1' })) };
  const r = { jobs, outbox, audit, agentRuns: { record: vi.fn() } };
  return { uow: { read: r, run: (fn: (x: typeof r) => unknown) => fn(r) } as never, jobs, outbox, audit };
}

describe('summary service', () => {
  it('writes the job and its outbox event in one unit of work', async () => {
    const f = fakeUow();
    expect(await createSummaryService({ uow: f.uow }).request(owner, ' hello ')).toEqual({ jobId: 'j1' });
    expect(f.jobs.create).toHaveBeenCalledWith(
      expect.objectContaining({ input: { text: 'hello' }, requestedById: 'u1' }),
    );
    expect(f.outbox.add).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'demo.summary.requested', dedupeKey: 'demo.summary.requested:j1' }),
    );
  });

  it('requires a signed-in user and valid text', async () => {
    const s = createSummaryService({ uow: fakeUow().uow });
    await expect(s.request(ANONYMOUS, 'x')).rejects.toThrow(UnauthenticatedError);
    await expect(s.request(owner, '   ')).rejects.toThrow(ValidationError);
  });

  it("hides another user's job and only resumes a waiting one", async () => {
    const waiting = { id: 'j1', name: 'demo.summary', status: 'WAITING_FOR_INPUT', requestedById: 'u1' };
    await expect(
      createSummaryService({ uow: fakeUow(waiting).uow }).requestResume(stranger, 'j1', true),
    ).rejects.toThrow(NotFoundError);
    const running = { ...waiting, status: 'RUNNING' };
    await expect(
      createSummaryService({ uow: fakeUow(running).uow }).requestResume(owner, 'j1', true),
    ).rejects.toThrow(ConflictError);
    const f = fakeUow(waiting);
    await createSummaryService({ uow: f.uow }).requestResume(owner, 'j1', true);
    expect(f.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'demo.summary.review', actorUserId: 'u1' }),
    );
  });

  it('skips a job that already finished (redelivered message)', async () => {
    const f = fakeUow({ id: 'j1', status: 'SUCCEEDED', input: { text: 'x' } });
    f.jobs.markRunning.mockResolvedValue(false);
    const workflow = { id: 'w', start: vi.fn(), resume: vi.fn() };
    expect(await createSummaryService({ uow: f.uow, workflow }).process('j1', { finalAttempt: false })).toBe(
      'skipped',
    );
    expect(workflow.start).not.toHaveBeenCalled();
  });
});
