import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createJobMonitorService } from '../src';
import { startHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
}, 120_000);
afterAll(() => h?.stop());

describe('ops metrics (P4.5)', () => {
  it('reports queue age, webhook rejection rate, AI budget use and DB saturation', async () => {
    await h.prisma.outboxEvent.create({
      data: {
        type: 'x',
        aggregateId: '00000000-0000-7000-8000-000000000001',
        dedupeKey: 'k1',
        createdAt: new Date(h.clock.now().getTime() - 120_000),
      },
    });
    await h.prisma.webhookDelivery.createMany({
      data: [
        { source: 'github', deliveryId: 'a', event: 'push', status: 'PROCESSED', receivedAt: h.clock.now() },
        { source: 'github', deliveryId: 'b', event: 'push', status: 'REJECTED', receivedAt: h.clock.now() },
      ],
    });
    await h.prisma.agentRun.create({
      data: {
        agentName: 'x',
        trigger: 't',
        provider: 'mock',
        model: 'm',
        latencyMs: 1,
        status: 'succeeded',
        inputTokens: 600,
        outputTokens: 400,
        createdAt: h.clock.now(),
      },
    });
    const m = await createJobMonitorService({ uow: h.uow, clock: h.clock }).metrics(10_000);
    expect(m.outboxBacklog).toBe(1);
    expect(m.outboxOldestAgeSeconds).toBeGreaterThanOrEqual(120);
    expect(m.webhookRejectionRate).toBe(0.5);
    expect(m.aiTokens24h).toBe(1000);
    expect(m.aiBudgetUsed).toBe(0.1);
    expect(m.dbConnectionsUsed).toBeGreaterThan(0);
    expect(m.dbConnectionSaturation).toBeLessThan(1);
  });
});
