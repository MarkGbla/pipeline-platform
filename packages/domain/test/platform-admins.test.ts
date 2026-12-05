import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createIdentityService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
}, 120_000);
afterAll(() => h?.stop());

describe('platform staff live in their own table', () => {
  it('a grant gives the role on the next request; a revocation takes it away; deletion revokes it', async () => {
    const id = createIdentityService({ uow: h.uow, clock: h.clock } as never);
    const u = await h.user('staff@example.org');
    const token = (await h.prisma.session.findFirstOrThrow({ where: { userId: u.userId } })).sessionToken;
    const roles = async () => {
      const a = await id.actorForSessionToken(token);
      return a.kind === 'user' ? a.platformRoles : null;
    };
    expect(await roles()).toEqual([]);
    await h.uow.read.platformAdmins.grant(u.userId, 'ADMIN', null, 'bootstrap');
    expect(await roles()).toEqual(['ADMIN']);
    expect(await h.uow.read.platformAdmins.revoke(u.userId, null, 'left', h.clock.now())).toBe(1);
    expect(await roles()).toEqual([]);
    await h.uow.read.platformAdmins.grant(u.userId, 'MODERATOR', null, 'back as moderator');
    expect(await roles()).toEqual(['MODERATOR']);
    await h.uow.run((r) => r.privacy.anonymizeUser(u.userId));
    const row = await h.uow.read.platformAdmins.find(u.userId);
    expect(row?.revokedAt).not.toBeNull();
    expect(row?.revokeReason).toBe('Account deleted');
  });
});
