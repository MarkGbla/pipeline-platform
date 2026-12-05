import { createModels, sampleFromSchema } from '@pipeline/integrations';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ApplicationDraftSchema,
  AssessmentOutputSchema,
  AssistantOutputSchema,
  createEligibilityScreener,
  EligibilityReportSchema,
  EngineeringOutputSchema,
  EvidenceReviewSchema,
  FundingMilestonesSchema,
  MatchExplanationSchema,
  SummaryDraftSchema,
} from '../src';

const SCHEMAS = {
  ApplicationDraftSchema,
  AssessmentOutputSchema,
  AssistantOutputSchema,
  EligibilityReportSchema,
  EngineeringOutputSchema,
  EvidenceReviewSchema,
  FundingMilestonesSchema,
  MatchExplanationSchema,
  SummaryDraftSchema,
};

describe('offline mock model', () => {
  it.each(Object.entries(SCHEMAS))('builds output that passes %s', (_, schema) => {
    expect(schema.safeParse(sampleFromSchema(z.toJSONSchema(schema) as never)).success).toBe(true);
  });

  it('answers an agent in its own shape when the configured answer does not fit', async () => {
    const runs: string[] = [];
    const screener = createEligibilityScreener({
      ...(({ reasoning, provider }) => ({ model: reasoning, provider }))(
        createModels({ provider: 'mock', response: JSON.stringify({ summary: 's', keywords: [] }) }),
      ),
      aiSwitch: { enabled: true, disabledAgents: [] },
      recordRun: async (c) => (runs.push(c.status), 'run-1'),
    });
    const input = { projectId: 'p', name: 'n', summary: 's', problem: 'p', intendedUsers: 'u', sdgs: [] };
    const { report } = await screener.screen(input as never, {});
    expect(report.publicPurpose.finding).toContain('Mock');
    expect(runs).toEqual(['succeeded']);
  });
});
