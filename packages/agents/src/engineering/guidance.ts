import { Agent } from '@mastra/core/agent';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { AgentCall, EngineeringAdvisor } from '@pipeline/domain';
import { z } from 'zod';
import type { AiSwitch } from '../platform/registry';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

const MAX_FILES = 400;

export const EngineeringOutputSchema = z.object({
  tasks: z
    .array(
      z.object({
        ruleId: z.string().max(80),
        title: z.string().min(5).max(140),
        description: z.string().max(4000),
        proposedChange: z.string().max(4000),
        affectedFiles: z.array(z.string().max(300)).max(20),
        acceptanceCriteria: z.array(z.string().max(500)).min(1).max(10),
        skills: z.array(z.string().max(40)).max(8),
        complexity: z.number().int().min(1).max(5),
      }),
    )
    .max(60),
});

const INSTRUCTIONS = `You are the Engineering Agent of Pipeline. For each readiness gap you are given, write one task a
contributor could pick up: a short imperative title, a description of why it matters (based on the requirement),
the proposed change, the files likely affected (existing paths from the file list, or new files to create),
testable acceptance criteria, the skills needed (lowercase, e.g. "typescript", "technical writing", "licensing")
and a complexity from 1 (an hour) to 5 (weeks). Keep the ruleId exactly as given. Do not claim that finishing the
task makes the project compliant or certified: a reviewer and a new assessment decide that. ${UNTRUSTED_POLICY}`;

export function buildEngineeringPrompt(input: Parameters<EngineeringAdvisor['advise']>[0]): string {
  return [
    'Gaps:',
    ...input.gaps.map(
      (g) =>
        `- ${g.ruleId}\n  Requirement: ${g.requirement}\n  Guidance: ${g.guidance}\n  Evidence needed: ${g.evidenceNeeded.join('; ')}\n  Gaps found:\n${g.gaps.length ? wrapUntrusted(`gaps:${g.ruleId}`, g.gaps.join('; '), 2000) : 'none listed'}`,
    ),
    wrapUntrusted('form:summary', input.summary, 1000),
    wrapUntrusted('repo:file-list', input.files.slice(0, MAX_FILES).join('\n'), 20_000),
  ].join('\n\n');
}

/** Engineering Agent (P2.2): rewrites gap guidance for this repository. Advisory only. */
export function createEngineeringAdvisor(deps: {
  model: LanguageModelV4;
  provider: string;
  aiSwitch: AiSwitch;
  recordRun: (call: AgentCall & { projectId: string; correlationId?: string }) => Promise<string>;
}): EngineeringAdvisor {
  const agent = new Agent({
    id: 'engineering-guidance',
    name: 'Engineering Agent',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    async advise(input, ctx) {
      const out = await runStructured({
        name: 'engineering-guidance',
        agent,
        prompt: buildEngineeringPrompt(input),
        schema: EngineeringOutputSchema,
        aiSwitch: deps.aiSwitch,
        meta: { provider: deps.provider, model: deps.model.modelId },
        onCall: async (call) =>
          void (await deps.recordRun({
            ...call,
            projectId: input.projectId,
            correlationId: ctx.correlationId,
          })),
      });
      const asked = new Set(input.gaps.map((g) => g.ruleId));
      return out.tasks.filter((t) => asked.has(t.ruleId));
    },
  };
}
