import { createContainer } from './container';
import { logger } from './logger';

const container = createContainer();
await container.prisma.$queryRaw`SELECT 1`;
logger.info('worker started');

// Processors register their closers here (BullMQ workers drain on close) — P0.6.
const closers: Array<() => Promise<unknown>> = [];
// shortcut: keeps the process alive until BullMQ workers exist to do so; remove in P0.6.
const keepAlive = setInterval(() => {}, 1 << 30);

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, 'shutting down');
  clearInterval(keepAlive);
  const timer = setTimeout(() => {
    logger.error('shutdown timed out');
    process.exit(1);
  }, 30_000);
  await Promise.allSettled(closers.map((c) => c()));
  await container.prisma.$disconnect();
  clearTimeout(timer);
  logger.info('stopped');
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
