import 'dotenv/config';
import { createPrismaClient } from '../src/client';
import { SDGS } from './sdgs';

const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const prisma = createPrismaClient(url);

for (const s of SDGS) {
  const data = { code: `SDG${s.id}`, title: s.title };
  await prisma.sdg.upsert({ where: { id: s.id }, create: { id: s.id, ...data }, update: data });
}
console.log(`seeded ${SDGS.length} SDGs`);

// Dev-only bootstrap admin, linked to a GitHub account ID. Never runs in production.
const githubId = process.env.DEV_ADMIN_GITHUB_ID;
if (githubId && process.env.NODE_ENV !== 'production') {
  const existing = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: 'github', providerAccountId: githubId } },
  });
  if (existing) {
    await prisma.user.update({ where: { id: existing.userId }, data: { platformRoles: ['ADMIN'] } });
  } else {
    await prisma.user.create({
      data: {
        name: 'Dev admin',
        platformRoles: ['ADMIN'],
        accounts: { create: { type: 'oauth', provider: 'github', providerAccountId: githubId } },
      },
    });
  }
  console.log(`dev admin linked to GitHub ID ${githubId}`);
}

await prisma.$disconnect();
