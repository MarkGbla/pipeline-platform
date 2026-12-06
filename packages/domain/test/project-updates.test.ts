import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createProjectUpdateService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let owner: Awaited<ReturnType<Harness['user']>>;
let maintainer: Awaited<ReturnType<Harness['user']>>;
let fan: Awaited<ReturnType<Harness['user']>>;

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('u-owner@example.org');
  maintainer = await h.user('u-maint@example.org');
  fan = await h.user('u-fan@example.org');
  const p = await h.prisma.project.create({
    data: { slug: 'shipping', name: 'Shipping', summary: 's', state: 'APPROVED', ownerUserId: owner.userId },
  });
  await h.prisma.projectMembership.createMany({
    data: [
      { projectId: p.id, userId: owner.userId, role: 'OWNER' },
      { projectId: p.id, userId: maintainer.userId, role: 'MAINTAINER' },
    ],
  });
  await h.prisma.project.create({
    data: { slug: 'quiet-draft', name: 'Draft', summary: 's', state: 'DRAFT' },
  });
}, 120_000);
afterAll(() => h?.stop());

const svc = () => createProjectUpdateService({ uow: h.uow, clock: h.clock });

describe('owner-written project updates', () => {
  it('only the team posts and removes; everyone reads them newest first, without who wrote them', async () => {
    await expect(svc().post(fan, 'shipping', { title: 'Hello', body: 'Hi there' })).rejects.toMatchObject({
      code: 'update.not_team',
    });
    await expect(
      svc().post({ kind: 'anonymous' } as never, 'shipping', { title: 'Hey', body: 'Hi' }),
    ).rejects.toThrow();
    await expect(
      svc().post(owner, 'quiet-draft', { title: 'Hello', body: 'Hi there' }),
    ).rejects.toMatchObject({
      code: 'project.not_found',
    });
    await expect(
      svc().post(owner, 'shipping', { title: 'Hi', body: 'Too short a title' }),
    ).rejects.toMatchObject({
      code: 'update.title_length',
    });

    await svc().post(owner, 'shipping', { title: '  Offline mode  ', body: 'Works without a signal now.' });
    const { id } = await svc().post(maintainer, 'shipping', { title: 'v2 is out', body: 'New map tiles.' });

    const anon = await svc().list('shipping', { kind: 'anonymous' } as never);
    expect(anon.canPost).toBe(false);
    expect(anon.projectId).toBeNull();
    expect(anon.updates.map((u) => u.title)).toEqual(['v2 is out', 'Offline mode']);
    expect(Object.keys(anon.updates[0]!).sort()).toEqual(['body', 'createdAt', 'id', 'title']);
    expect((await svc().list('shipping', fan)).canPost).toBe(false);
    expect((await svc().list('shipping', owner)).canPost).toBe(true);

    await expect(svc().remove(fan, id)).rejects.toMatchObject({ code: 'update.not_team' });
    await svc().remove(owner, id);
    expect((await svc().list('shipping', fan)).updates.map((u) => u.title)).toEqual(['Offline mode']);
    await expect(svc().remove(owner, id)).rejects.toMatchObject({ code: 'update.not_found' });
  });

  it('a deleted account leaves its updates on the project, without an author', async () => {
    await h.uow.run((r) => r.privacy.anonymizeUser(owner.userId));
    const rows = await h.prisma.projectUpdate.findMany({ where: { title: 'Offline mode' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.authorUserId).toBeNull();
  });
});
