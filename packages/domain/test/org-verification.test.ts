import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOrganizationService,
  createOrgVerificationService,
  emailMatchesWebsite,
  type Actor,
} from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
let svc: ReturnType<typeof createOrgVerificationService>;
let owner: Actor & { kind: 'user' };
let admin: Actor;
let orgId: string;
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)![1]!);
const input = {
  legalName: 'Open Health Fund Ltd',
  registrationCountry: 'sl',
  website: 'https://www.openhealth.example',
  officialEmail: 'grants@openhealth.example',
  documents: ['https://openhealth.example/registration.pdf'],
  contactName: 'Grants Officer',
};

beforeAll(async () => {
  h = await startHarness();
  owner = await h.user('owner@openhealth.example');
  const a = await h.user('admin@example.org', ['ADMIN']);
  admin = { ...a, elevatedUntil: new Date(h.clock.now().getTime() + 3600_000) };
  const deps = {
    uow: h.uow,
    clock: h.clock,
    tokens: h.tokens,
    email: h.email,
    appUrl: 'https://pipeline.test',
  };
  orgId = (await createOrganizationService(deps).create(owner, { name: 'Open Health Fund', type: 'FUNDER' }))
    .id;
  svc = createOrgVerificationService(deps);
}, 120_000);
afterAll(() => h?.stop());

describe('institution verification (P3.1)', () => {
  it('matches the official email to the website domain', () => {
    expect(emailMatchesWebsite('a@openhealth.example', 'https://www.openhealth.example')).toBe(true);
    expect(emailMatchesWebsite('a@grants.openhealth.example', 'https://openhealth.example')).toBe(true);
    expect(emailMatchesWebsite('a@gmail.com', 'https://openhealth.example')).toBe(false);
    expect(emailMatchesWebsite('a@gov.sl', 'https://health.gov.sl')).toBe(false);
  });

  it('needs a confirmed email before an admin can verify; only org admins request', async () => {
    const stranger = await h.user('x@example.org');
    await expect(svc.request(stranger, orgId, input)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    await expect(
      svc.request(owner, orgId, { ...input, officialEmail: 'me@gmail.com' }),
    ).rejects.toMatchObject({ code: 'verification.email_domain' });

    const { id } = await svc.request(owner, orgId, input);
    expect((await h.prisma.organization.findUniqueOrThrow({ where: { id: orgId } })).verificationStatus).toBe(
      'PENDING',
    );
    await expect(svc.queue(owner)).rejects.toMatchObject({ kind: 'FORBIDDEN' });
    await expect(
      svc.decide(admin, id, { decision: 'VERIFIED', reason: 'Registration checked' }),
    ).rejects.toMatchObject({
      code: 'verification.email_unconfirmed',
    });

    await svc.confirmEmail(tokenFrom(h.sent.at(-1)!.text));
    await expect(svc.confirmEmail(tokenFrom(h.sent.at(-1)!.text))).rejects.toMatchObject({
      code: 'verification.bad_token',
    });
    expect(await svc.decide(admin, id, { decision: 'VERIFIED', reason: 'Registration checked' })).toEqual({
      state: 'VERIFIED',
    });
    await expect(
      svc.decide(admin, id, { decision: 'REJECTED', reason: 'Changed my mind' }),
    ).rejects.toMatchObject({ code: 'verification.already_decided' });
    expect((await h.prisma.organization.findUniqueOrThrow({ where: { id: orgId } })).verificationStatus).toBe(
      'VERIFIED',
    );
  });

  it('re-verification keeps the org verified while pending; revocation unverifies it', async () => {
    const { id } = await svc.request(owner, orgId, { ...input, contactName: 'New Officer' });
    expect((await h.prisma.organization.findUniqueOrThrow({ where: { id: orgId } })).verificationStatus).toBe(
      'VERIFIED',
    );
    await svc.decide(admin, id, { decision: 'INFO_REQUESTED', reason: 'Please add the new certificate' });
    await svc.revoke(admin, orgId, 'Registration was struck off');
    expect((await h.prisma.organization.findUniqueOrThrow({ where: { id: orgId } })).verificationStatus).toBe(
      'UNVERIFIED',
    );
    expect((await svc.status(owner, orgId)).map((v) => v.state)).toEqual(['INFO_REQUESTED', 'REVOKED']);
  });
});
