import 'dotenv/config';
import { parseArgs } from 'node:util';
import { createPrismaClient } from '../src/client';
import type { PlatformRole } from '../src/generated/prisma/client';
import { createPlatformAdminRepository } from '../src/repositories/platform-admin';

/**
 * Grants (or revokes) a platform staff role, creating the user if they haven't signed in yet. Audited as a system
 * action. Use it for the first admin of a deployment; later admins can be granted the same way.
 *
 *   pnpm db:seed:admin you@example.org
 *   pnpm db:seed:admin mod@example.org --role MODERATOR --reason "Community moderation"
 *   pnpm db:seed:admin old@example.org --revoke --reason "Left the team"
 */
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    role: { type: 'string', default: 'ADMIN' },
    reason: { type: 'string' },
    revoke: { type: 'boolean', default: false },
  },
});
const email = positionals[0]?.trim().toLowerCase();
const role = values.role!.toUpperCase() as PlatformRole;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('usage: pnpm db:seed:admin <email> [--role ADMIN|MODERATOR] [--reason "..."] [--revoke]');
  process.exit(1);
}
if (!['ADMIN', 'MODERATOR'].includes(role)) {
  console.error(`unknown role "${values.role}" (ADMIN or MODERATOR)`);
  process.exit(1);
}
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const prisma = createPrismaClient(url);
const admins = createPlatformAdminRepository(prisma);

const audit = (action: string, userId: string, reason: string, summary: object) =>
  prisma.auditEvent.create({
    data: { actorKind: 'SYSTEM', action, targetType: 'user', targetId: userId, reason, summary },
  });

if (values.revoke) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  const reason = values.reason ?? 'Revoked with the seed command';
  const n = user ? await admins.revoke(user.id, null, reason, new Date()) : 0;
  if (n) await audit('admin.revoked', user!.id, reason, { via: 'seed:admin' });
  console.log(n ? `revoked staff role of ${email}` : `${email} has no active staff role`);
} else {
  const reason = values.reason ?? 'Bootstrap admin (seed command)';
  const user = await prisma.user.upsert({
    where: { email },
    create: { email },
    update: {},
    select: { id: true },
  });
  await admins.grant(user.id, role, null, reason);
  await audit('admin.granted', user.id, reason, { role, via: 'seed:admin' });
  console.log(
    `${email} is now ${role}. Sign in with an email link, then enrol your authenticator on Account.`,
  );
}
await prisma.$disconnect();
