import { Agent } from '@mastra/core/agent';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { AgentCall, FundingAdvisor } from '@pipeline/domain';
import { z } from 'zod';
import type { AiSwitch } from '../platform/registry';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

export const FundingMilestonesSchema = z.object({
  milestones: z
    .array(
      z.object({
        title: z.string().min(3).max(200),
        deliverables: z.array(z.string().max(500)).max(20),
        acceptanceCriteria: z.array(z.string().max(500)).min(1).max(20),
        weight: z.number().int().min(1).max(100),
        ruleIds: z.array(z.string().max(80)).max(20),
        taskIds: z.array(z.string().max(60)).max(20),
      }),
    )
    .min(1)
    .max(12),
});

const INSTRUCTIONS = `You are the Funding Agent of Pipeline. Draft a milestone plan for a grant to an open-source digital public
good, based on its outstanding readiness gaps and roadmap tasks. Each milestone needs deliverables, acceptance criteria
a reviewer can check against evidence, the rule ids and task ids it addresses (only ids you were given), and a weight
from 1 to 100 for its share of the budget. Never state amounts: the platform converts weights into exact allocations.
This is a draft for people to edit and approve; never imply approval, payment or DPG certification. ${UNTRUSTED_POLICY}`;

export function buildFundingPrompt(input: Parameters<FundingAdvisor['draftMilestones']>[0]): string {
  return [
    `Total budget: ${input.total}`,
    wrapUntrusted('project', input.projectName, 200),
    wrapUntrusted(
      'gaps',
      input.gaps
        .map((g) => `${g.ruleId} [${g.indicator}] ${g.requirement} Gaps: ${g.gaps.join('; ')}`)
        .join('\n'),
      15_000,
    ),
    wrapUntrusted(
      'tasks',
      input.tasks.map((t) => `${t.id} ${t.state} "${t.title}" rules: ${t.ruleIds.join(',')}`).join('\n'),
      10_000,
    ),
  ].join('\n\n');
}

/** Funding Agent (P3.3): milestone drafts with weights. The service allocates exact amounts and drops unknown ids. */
export function createFundingAdvisor(deps: {
  model: LanguageModelV4;
  provider: string;
  aiSwitch: AiSwitch;
  recordRun: (call: AgentCall & { projectId: string; correlationId?: string }) => Promise<string>;
}): FundingAdvisor {
  const agent = new Agent({
    id: 'funding-milestones',
    name: 'Funding Agent',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    async draftMilestones(input, ctx) {
      const out = await runStructured({
        name: 'funding-milestones',
        agent,
        prompt: buildFundingPrompt(input),
        schema: FundingMilestonesSchema,
        aiSwitch: deps.aiSwitch,
        meta: { provider: deps.provider, model: deps.model.modelId },
        onCall: async (call) =>
          void (await deps.recordRun({
            ...call,
            projectId: input.projectId,
            correlationId: ctx.correlationId,
          })),
      });
      return out.milestones;
    },
  };
}
