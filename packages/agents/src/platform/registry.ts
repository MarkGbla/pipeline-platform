/** Every agent the platform can run, with its model tier and budget. Agents not listed here cannot run. */
export const AGENT_REGISTRY = {
  summarizer: {
    purpose: 'Demo summary workflow (P0.6)',
    tier: 'fast',
    maxOutputTokens: 1000,
    timeoutMs: 60_000,
  },
  'compliance-eligibility': {
    purpose: 'Eligibility screening of submitted projects (P1.5). Advisory only; never decides admission.',
    tier: 'reasoning',
    maxOutputTokens: 4000,
    timeoutMs: 120_000,
  },
  'compliance-assessment': {
    purpose:
      'Interprets evidence for ai_interpretation rules of the DPG Standard (P1.9). Must cite evidence refs.',
    tier: 'reasoning',
    maxOutputTokens: 8000,
    timeoutMs: 180_000,
  },
  'application-drafter': {
    purpose:
      'Drafts long DPG application answers from verified evidence, citing it (P3.7). The owner reviews and confirms.',
    tier: 'reasoning',
    maxOutputTokens: 6000,
    timeoutMs: 180_000,
  },
  'funding-milestones': {
    purpose:
      'Drafts milestone plans with budget weights for funding proposals (P3.3). Drafts only; never approves.',
    tier: 'reasoning',
    maxOutputTokens: 6000,
    timeoutMs: 180_000,
  },
  'funding-evidence-review': {
    purpose:
      'Recommends approve/request changes on milestone evidence for the human funder reviewer (P3.4). Advisory.',
    tier: 'reasoning',
    maxOutputTokens: 3000,
    timeoutMs: 120_000,
  },
  'project-assistant': {
    purpose:
      'Answers maintainer questions from the project’s own assessment and roadmap, with refs (P2.8). Advisory.',
    tier: 'fast',
    maxOutputTokens: 3000,
    timeoutMs: 90_000,
  },
  'community-matching': {
    purpose:
      'Explains in one sentence why a matched open task could suit a contributor (P2.6). Advisory; never ranks people.',
    tier: 'fast',
    maxOutputTokens: 2000,
    timeoutMs: 60_000,
  },
  'engineering-guidance': {
    purpose:
      'Turns assessment gaps into proposed roadmap tasks with guidance (P2.2). Advisory; never changes results.',
    tier: 'reasoning',
    maxOutputTokens: 8000,
    timeoutMs: 180_000,
  },
} as const satisfies Record<
  string,
  { purpose: string; tier: 'fast' | 'reasoning'; maxOutputTokens: number; timeoutMs: number }
>;
export type AgentName = keyof typeof AGENT_REGISTRY;

/** Kill switch: AI can be turned off globally or per agent (env, read at start-up). */
export type AiSwitch = { enabled: boolean; disabledAgents: string[] };
export const parseAiSwitch = (env: Record<string, string | undefined>): AiSwitch => ({
  enabled: (env.AI_ENABLED ?? 'true').toLowerCase() !== 'false',
  disabledAgents: (env.AI_DISABLED_AGENTS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
});
export const agentEnabled = (s: AiSwitch, name: AgentName) => s.enabled && !s.disabledAgents.includes(name);

export class AgentDisabledError extends Error {
  constructor(name: string) {
    super(`agent "${name}" is turned off`);
  }
}
