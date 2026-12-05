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

// Admins: `pnpm db:seed:admin <email>` (see prisma/seed-admin.ts).

await prisma.$disconnect();
