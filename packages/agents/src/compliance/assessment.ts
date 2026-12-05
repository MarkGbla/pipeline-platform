import { Agent } from '@mastra/core/agent';
import type { LanguageModelV4 } from '@ai-sdk/provider';
import type { AgentCall, AssessmentInterpreter } from '@pipeline/domain';
import { z } from 'zod';
import type { AiSwitch } from '../platform/registry';
import { runStructured } from '../platform/run-agent';
import { UNTRUSTED_POLICY, wrapUntrusted } from '../platform/untrusted';

const MAX_FILE_CHARS = 6000;
const MAX_TOTAL_CHARS = 60_000;

export const AssessmentOutputSchema = z.object({
  results: z
    .array(
      z.object({
        ruleId: z.string().max(80),
        status: z.enum(['MET', 'PARTIAL', 'NOT_MET', 'HUMAN_VERIFICATION_REQUIRED']),
        confidence: z.enum(['low', 'medium', 'high']),
        findings: z.string().max(2000),
        evidenceRefs: z.array(z.string().max(300)).max(20),
        gaps: z.array(z.string().max(300)).max(10),
        actions: z.array(z.string().max(300)).max(10),
      }),
    )
    .max(60),
});

const INSTRUCTIONS = `You assess an open project against rules of the Digital Public Goods Standard for an internal
readiness report. For each rule you are given, decide MET, PARTIAL, NOT_MET or HUMAN_VERIFICATION_REQUIRED from the
evidence only. Every claim must cite evidence using the exact refs listed under "Citable refs" (for example
"repo:README.md", "form:problem", "answer:i7.laws"). If no evidence supports a rule, it is NOT_MET; if evidence
exists but needs a person to confirm it, use HUMAN_VERIFICATION_REQUIRED. Never mark a rule not applicable, never
invent refs, and never describe the project as a certified or recognized digital public good. Gaps state what is
missing; actions are concrete next steps for the owner. ${UNTRUSTED_POLICY}`;

export function buildAssessmentPrompt(input: Parameters<AssessmentInterpreter['interpret']>[0]): string {
  const { data } = input;
  const parts = [
    'Rules to assess:',
    ...input.rules.map(
      (r) => `- ${r.id}: evidence needed: ${r.evidence.join('; ')}. Guidance: ${r.guidance}`,
    ),
    `Citable refs:\n${input.refs.join('\n')}`,
    wrapUntrusted('form:summary', data.project.summary, 1000),
    wrapUntrusted('form:problem', data.project.problem, 4000),
    wrapUntrusted('form:intendedUsers', data.project.intendedUsers, 2000),
    wrapUntrusted('form:license', data.project.license, 200),
    ...data.project.sdgs.map((s) =>
      wrapUntrusted(`form:sdg:${s.sdgId}`, `SDG ${s.sdgId}: ${s.rationale ?? ''}`, 1000),
    ),
    ...data.answers.map((a) =>
      wrapUntrusted(
        `answer:${a.questionId}`,
        typeof a.value === 'string' ? a.value : JSON.stringify(a.value),
        3000,
      ),
    ),
  ];
  let budget = MAX_TOTAL_CHARS;
  for (const f of data.repo?.files ?? []) {
    if (!f.content || budget <= 0) continue;
    const text = f.content.slice(0, Math.min(MAX_FILE_CHARS, budget));
    budget -= text.length;
    parts.push(wrapUntrusted(`repo:${f.path}`, text, MAX_FILE_CHARS));
  }
  if (!data.repo) parts.push('No repository is connected.');
  return parts.join('\n\n');
}

/** Compliance Agent: AI interpretation checks for the assessment engine (P1.9). */
export function createAssessmentInterpreter(deps: {
  model: LanguageModelV4;
  provider: string;
  aiSwitch: AiSwitch;
  recordRun: (call: AgentCall & { projectId: string; correlationId?: string }) => Promise<string>;
}): AssessmentInterpreter {
  const agent = new Agent({
    id: 'compliance-assessment',
    name: 'Compliance Agent (assessment)',
    instructions: INSTRUCTIONS,
    model: deps.model,
  });
  return {
    async interpret(input, ctx) {
      const out = await runStructured({
        name: 'compliance-assessment',
        agent,
        prompt: buildAssessmentPrompt(input),
        schema: AssessmentOutputSchema,
        aiSwitch: deps.aiSwitch,
        meta: { provider: deps.provider, model: deps.model.modelId },
        onCall: async (call) =>
          void (await deps.recordRun({
            ...call,
            projectId: input.projectId,
            correlationId: ctx.correlationId,
          })),
      });
      const asked = new Set(input.rules.map((r) => r.id));
      return out.results.filter((r) => asked.has(r.ruleId));
    },
  };
}
