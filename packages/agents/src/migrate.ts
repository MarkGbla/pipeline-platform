// Deploy-time: creates/updates Mastra's tables as the migrator role. Usage: pnpm --filter @pipeline/agents mastra:migrate
import { PostgresStore } from '@mastra/pg';

const url = process.env.MIGRATE_DATABASE_URL;
if (!url) throw new Error('MIGRATE_DATABASE_URL is not set');
const store = new PostgresStore({
  id: 'pipeline-mastra-migrate',
  connectionString: url,
  schemaName: 'mastra',
});
await store.init();
await store.close();
console.log('mastra storage ready');
