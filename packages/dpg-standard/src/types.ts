import { z } from 'zod';

export const IndicatorId = z.enum(['1', '2', '3', '4', '5', '6', '7', '8', '9', '9a', '9b', '9c']);
export type IndicatorId = z.infer<typeof IndicatorId>;

export const SolutionCategory = z.enum(['open_software', 'open_content', 'open_data', 'open_ai_model']);
export type SolutionCategory = z.infer<typeof SolutionCategory>;

export const Indicator = z.object({
  id: IndicatorId,
  /** Sub-indicators (9a–9c) point at their parent. */
  parent: IndicatorId.optional(),
  name: z.string(),
  requirement: z.string(),
  requirementRef: z.url(),
});
export type Indicator = z.infer<typeof Indicator>;

/**
 * deterministic: a pure check over repository/project data · ai_interpretation: the Compliance Agent reads
 * evidence and must cite it · human_attestation: the owner states it · human_verification: an admin or reviewer
 * confirms it.
 */
export const RuleType = z.enum([
  'deterministic',
  'ai_interpretation',
  'human_attestation',
  'human_verification',
]);

/** When a rule applies. Omitted = always. A rule that does not apply needs a recorded rationale (P1.9). */
export const Applicability = z.object({
  categories: z.array(SolutionCategory).optional(),
  /** Applies when the answer to `question` is one of `in`. */
  answer: z.object({ question: z.string(), in: z.array(z.string()).min(1) }).optional(),
});

export const Rule = z.object({
  id: z.string().regex(/^I(\d|9[abc])\.[a-z0-9_]+$/),
  indicator: IndicatorId,
  type: RuleType,
  mandatory: z.boolean(),
  applicableWhen: Applicability.optional(),
  /** What evidence satisfies the rule. */
  evidence: z.array(z.string()).min(1),
  guidance: z.string(),
});
export type Rule = z.infer<typeof Rule>;

/** Where Pipeline can find an answer; `owner_input` means only the owner can supply it. */
export const EvidenceSource = z.enum([
  'project_profile',
  'repository_scan',
  'assessment_results',
  'contribution_records',
  'owner_input',
]);
export type EvidenceSource = z.infer<typeof EvidenceSource>;

export const ApplicationQuestion = z.object({
  id: z.string().regex(/^[a-z0-9_.]+$/),
  /** null for general and scale-of-solution sections. */
  indicator: IndicatorId.nullable(),
  section: z.enum(['general', 'indicator', 'scale']),
  text: z.string(),
  help: z.string().optional(),
  required: z.boolean(),
  answerType: z.enum([
    'text',
    'long_text',
    'url_list',
    'boolean',
    'single_choice',
    'multi_choice',
    'country',
  ]),
  options: z.array(z.string()).optional(),
  /** Asked only when a previous answer matches. */
  askedWhen: z.object({ question: z.string(), in: z.array(z.string()).min(1) }).optional(),
  sources: z.array(EvidenceSource).min(1),
  /** Rules whose results can draft this answer. */
  rules: z.array(z.string()).default([]),
});
export type ApplicationQuestion = z.infer<typeof ApplicationQuestion>;

/** Repository path globs → rules a change there can affect. `**` = any depth, `*` = within a segment; case-insensitive. */
export const ImpactEntry = z.object({
  paths: z.array(z.string().min(1)),
  rules: z.array(z.string()).min(1),
});
export type ImpactEntry = z.infer<typeof ImpactEntry>;

export const StandardVersion = z.object({
  version: z.string(),
  upstreamCommit: z.string().length(40),
  indicators: z.array(Indicator),
  rules: z.array(Rule),
  questions: z.array(ApplicationQuestion),
  impact: z.array(ImpactEntry),
});
export type StandardVersion = z.infer<typeof StandardVersion>;
