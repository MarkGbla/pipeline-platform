import { Agent } from '@mastra/core/agent';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { AgentCall, MatchExplainer } from '@pipeline/domain';
import { z } from 'zod';
import type { AiSwitch } from '../platform/registry';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

export const MatchExplanationSchema = z.object({
  explanations: z.array(z.object({ taskId: z.string().max(60), text: z.string().min(1).max(300) })).max(10),
});

const INSTRUCTIONS = `You are the Community Agent of Pipeline. For each open task listed, write one short, friendly sentence
(under 40 words) telling this contributor why it could suit them, based only on the matching reasons and the profile
given. Keep the taskId exactly as given. Never promise payment, rewards, acceptance or a job; never rank or judge the
person; never invent skills they didn't list. ${UNTRUSTED_POLICY}`;

export function buildMatchPrompt(input: Parameters<MatchExplainer['explain']>[0]): string {
  const p = input.profile;
  return [
    wrapUntrusted(
      'profile',
      `Skills: ${p.skills.join(', ') || 'none listed'}\nInterests: ${p.interests.join(', ') || 'none listed'}\nSDG interests: ${p.sdgInterests.join(', ') || 'none'}\nExperience: ${p.experience ?? 'not stated'}`,
      2000,
    ),
    wrapUntrusted(
      'matches',
      input.matches
        .map(
          (m) =>
            `${m.taskId} "${m.title}" (project: ${m.project}) skills: ${m.skills.join(', ')}; reasons: ${m.reasons.join('; ')}`,
        )
        .join('\n'),
      8000,
    ),
  ].join('\n\n');
}

/** Community Agent (P2.6): explanations for deterministic matches. Advisory only; no tools. */
export function createMatchExplainer(deps: {
  model: LanguageModelV4;
  provider: string;
  aiSwitch: AiSwitch;
  recordRun: (call: AgentCall & { projectId?: string; correlationId?: string }) => Promise<string>;
}): MatchExplainer {
  const agent = new Agent({
    id: 'community-matching',
    name: 'Community Agent',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    async explain(input, ctx) {
      if (!input.matches.length) return [];
      const out = await runStructured({
        name: 'community-matching',
        agent,
        prompt: buildMatchPrompt(input),
        schema: MatchExplanationSchema,
        aiSwitch: deps.aiSwitch,
        meta: { provider: deps.provider, model: deps.model.modelId },
        onCall: async (call) => void (await deps.recordRun({ ...call, correlationId: ctx.correlationId })),
      });
      return out.explanations;
    },
  };
}
