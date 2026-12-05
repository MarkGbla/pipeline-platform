import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createPrismaClient, createUnitOfWork, type PrismaClient, type UnitOfWork } from '@pipeline/db';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import type { Actor, Clock, EmailMessage, EmailProvider, SecretBox, Tokens, Totp } from '../src';

const root = fileURLToPath(new URL('../../..', import.meta.url));

/** A migrated Postgres per test file, plus fakes for the ports. */
export async function startHarness() {
  const pg: StartedPostgreSqlContainer = await new PostgreSqlContainer('postgres:18-alpine').start();
  const url = pg.getConnectionUri();
  execSync('pnpm --filter @pipeline/db exec prisma migrate deploy', {
    cwd: root,
    env: { ...process.env, MIGRATE_DATABASE_URL: url },
    stdio: 'pipe',
  });
  const prisma: PrismaClient = createPrismaClient(url);
  const uow: UnitOfWork = createUnitOfWork(prisma);

  let now = new Date('2026-12-04T12:00:00Z');
  const clock: Clock = { now: () => now };
  const sent: EmailMessage[] = [];
  const email: EmailProvider = {
    name: 'fake',
    send: async (m) => (sent.push(m), { messageId: String(sent.length) }),
  };
  let tokenSeq = 0;
  const tokens: Tokens = { random: () => `token-${++tokenSeq}`, hash: (t) => `hash:${t}` };
  const secretBox: SecretBox = { seal: (p) => `sealed:${p}`, open: (s) => s.replace(/^sealed:/, '') };
  /** Fake TOTP: code "1" + step digits is valid for that step; e.g. step 5 → "100005". */
  const step = () => BigInt(Math.floor(now.getTime() / 30_000));
  const totp: Totp = {
    newSecret: () => 'SECRET',
    verify: (_s, code) => (code === codeFor(step()) ? step() : null),
    uri: (s, l) => `otpauth://totp/${l}?secret=${s}`,
  };
  const codeFor = (s: bigint) => `1${(s % 100000n).toString().padStart(5, '0')}`;

  async function user(
    email: string,
    roles: ('ADMIN' | 'MODERATOR')[] = [],
  ): Promise<Actor & { kind: 'user' }> {
    const u = await prisma.user.create({
      data: {
        email,
        emailVerified: now,
        ...(roles[0]
          ? {
              platformAdmin: {
                create: { role: roles.includes('ADMIN') ? 'ADMIN' : roles[0], grantReason: 'test' },
              },
            }
          : {}),
      },
    });
    const s = await prisma.session.create({
      data: { userId: u.id, sessionToken: `st-${u.id}`, expires: new Date(now.getTime() + 7 * 864e5) },
    });
    return { kind: 'user', userId: u.id, platformRoles: roles, sessionId: s.id };
  }

  return {
    prisma,
    uow,
    clock,
    email,
    sent,
    tokens,
    secretBox,
    totp,
    currentCode: () => codeFor(step()),
    advance: (ms: number) => void (now = new Date(now.getTime() + ms)),
    user,
    async stop() {
      await prisma.$disconnect();
      await pg.stop();
    },
  };
}
export type Harness = Awaited<ReturnType<typeof startHarness>>;
