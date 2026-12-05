import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITS, createIdentityService, createRateLimitService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
}, 120_000);
afterAll(() => h?.stop());

describe('rate limits (P4.1)', () => {
  it('public search is limited per IP hash and skipped without one', async () => {
    const rl = createRateLimitService({ uow: h.uow, clock: h.clock });
    for (let i = 0; i < LIMITS.publicSearch.limit; i++) await rl.check('publicSearch', 'ip-a');
    await expect(rl.check('publicSearch', 'ip-a')).rejects.toMatchObject({
      code: 'rate_limited.publicSearch',
    });
    await rl.check('publicSearch', 'ip-b');
    await rl.check('publicSearch', undefined);
    h.advance(LIMITS.publicSearch.windowMs + 1);
    await rl.check('publicSearch', 'ip-a');
  });

  it('sign-in emails are limited per IP, not only per address', async () => {
    const id = createIdentityService({ uow: h.uow, clock: h.clock } as never);
    for (let i = 0; i < LIMITS.signInIp.limit; i++) await id.allowSignInEmail(`u${i}@example.org`, 'ip-c');
    await expect(id.allowSignInEmail('new@example.org', 'ip-c')).rejects.toMatchObject({
      code: 'rate_limited.signInIp',
    });
  });
});
