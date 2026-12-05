import { Agent } from '@mastra/core/agent';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { AgentCall, ProjectAssistant } from '@pipeline/domain';
import { z } from 'zod';
import type { AiSwitch } from '../platform/registry';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

export const AssistantOutputSchema = z.object({
  facts: z.array(z.object({ text: z.string().max(1000), refs: z.array(z.string().max(80)).max(10) })).max(12),
  recommendations: z.array(z.string().max(1000)).max(8),
  proposedTasks: z
    .array(
      z.object({
        title: z.string().min(5).max(140),
        description: z.string().max(2000),
        ruleId: z.string().max(80).optional(),
      }),
    )
    .max(5),
});

const INSTRUCTIONS = `You are the Project Assistant of Pipeline. Answer the maintainer's question about their own project
using only the assessment results and roadmap tasks given. Split the answer into facts (each with refs: the rule ids
or task ids it rests on; a fact with no ref is your interpretation, say so), recommendations, and at most five
proposed tasks (with a ruleId when one applies). If the data doesn't answer the question, say that in a fact with no
refs. Never claim the project is compliant, certified or a recognized DPG. ${UNTRUSTED_POLICY}`;

export function buildAssistantPrompt(input: Parameters<ProjectAssistant['answer']>[0]): string {
  const c = input.context;
  return [
    `Project readiness: ${c.readiness ?? 'not assessed'}%`,
    wrapUntrusted(
      'assessment',
      c.rules
        .map(
          (r) => `${r.ruleId} [${r.indicator}] ${r.status}: ${r.findings ?? ''} Gaps: ${r.gaps.join('; ')}`,
        )
        .join('\n'),
      20_000,
    ),
    wrapUntrusted(
      'roadmap',
      c.tasks.map((t) => `${t.id} ${t.state} "${t.title}" rules: ${t.ruleIds.join(',')}`).join('\n'),
      10_000,
    ),
    wrapUntrusted('conversation', input.history.map((m) => `${m.role}: ${m.text}`).join('\n'), 6000),
    wrapUntrusted('question', input.question, 2000),
  ].join('\n\n');
}

/** Project Assistant (P2.8): grounded, advisory answers. The service drops refs that don't exist. */
export function createProjectAssistant(deps: {
  model: LanguageModelV4;
  provider: string;
  aiSwitch: AiSwitch;
  recordRun: (call: AgentCall & { projectId: string; correlationId?: string }) => Promise<string>;
}): ProjectAssistant {
  const agent = new Agent({
    id: 'project-assistant',
    name: 'Project Assistant',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    async answer(input, ctx) {
      return runStructured({
        name: 'project-assistant',
        agent,
        prompt: buildAssistantPrompt(input),
        schema: AssistantOutputSchema,
        aiSwitch: deps.aiSwitch,
        meta: { provider: deps.provider, model: deps.model.modelId },
        onCall: async (call) =>
          void (await deps.recordRun({
            ...call,
            projectId: input.projectId,
            correlationId: ctx.correlationId,
          })),
      });
    },
  };
}
