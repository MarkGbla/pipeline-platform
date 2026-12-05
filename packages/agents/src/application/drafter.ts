import { Agent } from '@mastra/core/agent';
import type { ApplicationDrafter } from '@pipeline/domain';
import { z } from 'zod';
import type { createFundingAdvisor } from '../funding/milestones';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

export const ApplicationDraftSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().max(80),
        value: z.string().min(1).max(8000),
        refs: z.array(z.string().max(200)).min(1).max(20),
      }),
    )
    .max(20),
});

const INSTRUCTIONS = `You are the Application Agent of Pipeline. Draft answers to Digital Public Goods application questions
for the project owner to review, using only the evidence given. Every answer must cite the refs of the evidence it relies on;
skip a question when the evidence doesn't support an answer. Write plainly and factually, in the project's voice; never
invent adopters, countries, numbers or certifications, and never claim the project is a recognized DPG. ${UNTRUSTED_POLICY}`;

/** Refs are ours (cite keys); labels can be repository paths, so they stay inside the untrusted block. */
export function buildApplicationPrompt(input: Parameters<ApplicationDrafter['draft']>[0]): string {
  const safeRef = (r: string) => r.replace(/[^\w:./@-]/g, '_').slice(0, 200);
  return [
    `Questions:\n${input.questions.map((q) => `- ${q.id}: ${q.text}${q.help ? ` (${q.help})` : ''}`).join('\n')}`,
    `Evidence (cite by ref):\n${input.evidence.map((e) => `[${safeRef(e.ref)}]\n${wrapUntrusted('evidence', `${e.label}\n${e.text}`, 2000)}`).join('\n\n')}`,
  ].join('\n\n');
}

/** Application Agent (P3.7): drafts long answers from verified evidence. The domain drops any uncited answer. */
export function createApplicationDrafter(
  deps: Parameters<typeof createFundingAdvisor>[0],
): ApplicationDrafter {
  const agent = new Agent({
    id: 'application-drafter',
    name: 'Application Agent',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    draft: async (input, ctx) =>
      (
        await runStructured({
          name: 'application-drafter',
          agent,
          prompt: buildApplicationPrompt(input),
          schema: ApplicationDraftSchema,
          aiSwitch: deps.aiSwitch,
          meta: { provider: deps.provider, model: deps.model.modelId },
          onCall: async (call) =>
            void (await deps.recordRun({
              ...call,
              projectId: input.projectId,
              correlationId: ctx.correlationId,
            })),
        })
      ).answers,
  };
}
