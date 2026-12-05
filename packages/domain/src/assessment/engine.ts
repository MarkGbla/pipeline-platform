import type { ApplicationQuestion, Rule, StandardVersion } from '@pipeline/dpg-standard';
import type { AssessmentInput, AssessmentStatus, EvidenceRef, RuleOutcome } from './types';

export const COUNTED_INDICATORS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** readiness = round(100 × met / 9). Only MET counts; partial or unverified never does. */
export const readiness = (metCount: number) => Math.round((100 * metCount) / COUNTED_INDICATORS.length);

const CATEGORY: Record<string, string> = {
  OPEN_SOFTWARE: 'open_software',
  OPEN_CONTENT: 'open_content',
  OPEN_DATA: 'open_data',
  OPEN_AI_MODEL: 'open_ai_model',
};
const answerOf = (i: AssessmentInput, q: string) => i.answers.find((a) => a.questionId === q);
const filled = (v: unknown) =>
  v !== null &&
  v !== undefined &&
  !(typeof v === 'string' && v.trim() === '') &&
  !(Array.isArray(v) && v.length === 0);

/**
 * Pure. Unanswered applicability questions count as applicable (conservative). Only sub-requirements can be
 * not-applicable; top-level indicators never are.
 */
export function applicability(rule: Rule, i: AssessmentInput): { applicable: boolean; rationale?: string } {
  const w = rule.applicableWhen;
  if (!w) return { applicable: true };
  if (w.categories && i.project.category && !w.categories.includes(CATEGORY[i.project.category] as never)) {
    return { applicable: false, rationale: `Applies only to ${w.categories.join(', ')} projects.` };
  }
  if (w.answer) {
    const a = answerOf(i, w.answer.question);
    if (a && filled(a.value) && !w.answer.in.includes(String(a.value))) {
      return {
        applicable: false,
        rationale: `Not applicable: the owner answered "${String(a.value)}" to ${w.answer.question}.`,
      };
    }
  }
  return { applicable: true };
}

/** Pure: human_attestation and human_verification rules from the owner's answers. */
export function attestationOutcome(
  rule: Rule,
  questions: ApplicationQuestion[],
  i: AssessmentInput,
): RuleOutcome {
  const qs = questions.filter((q) => q.rules.includes(rule.id) && q.required);
  const linked = qs.length ? qs : questions.filter((q) => q.rules.includes(rule.id));
  const missing = linked.filter((q) => !filled(answerOf(i, q.id)?.value));
  const evidence: EvidenceRef[] = linked
    .filter((q) => filled(answerOf(i, q.id)?.value))
    .map((q) => ({
      ref: `answer:${q.id}`,
      sourceType: 'ATTESTATION',
      excerpt: String(JSON.stringify(answerOf(i, q.id)!.value)).slice(0, 300),
      visibility: 'PRIVATE',
    }));
  if (linked.length === 0 || missing.length) {
    return {
      status: 'NOT_MET',
      gaps: missing.map((q) => `Unanswered: ${q.text}`),
      actions: ['Answer the attestation questions for this indicator on your dashboard.'],
      evidence,
    };
  }
  const verified = linked.every((q) => answerOf(i, q.id)!.verified);
  return verified
    ? {
        status: 'MET',
        confidence: 'high',
        findings: 'Owner attestation verified by a reviewer.',
        gaps: [],
        actions: [],
        evidence,
      }
    : {
        status: 'HUMAN_VERIFICATION_REQUIRED',
        findings: 'Owner has answered; awaiting reviewer verification.',
        gaps: ['Awaiting verification'],
        actions: [],
        evidence,
      };
}

/** Stable identity of the evidence behind a rule result; an override survives only while this is unchanged. */
export const evidenceFingerprint = (refs: EvidenceRef[]) =>
  refs
    .map((e) => `${e.ref}@${e.sha ?? e.excerpt ?? ''}`)
    .sort()
    .join('|');

export type ScoredRule = { rule: Rule; applicable: boolean; status: AssessmentStatus };

/**
 * Pure aggregation. An indicator is MET only if every applicable mandatory rule is MET. Indicator 9 includes 9a–9c,
 * so any open applicable mandatory sub-check blocks it.
 */
export function aggregateIndicator(rules: ScoredRule[]): AssessmentStatus {
  const relevant = rules.filter((r) => r.applicable && r.rule.mandatory);
  if (relevant.length === 0) return 'NOT_ASSESSED';
  const s = relevant.map((r) => r.status);
  if (s.every((x) => x === 'MET')) return 'MET';
  if (s.every((x) => x === 'MET' || x === 'HUMAN_VERIFICATION_REQUIRED'))
    return 'HUMAN_VERIFICATION_REQUIRED';
  if (s.every((x) => x === 'NOT_ASSESSED')) return 'NOT_ASSESSED';
  if (s.some((x) => x === 'MET' || x === 'PARTIAL' || x === 'HUMAN_VERIFICATION_REQUIRED')) return 'PARTIAL';
  return 'NOT_MET';
}

export function aggregate(standard: StandardVersion, scored: ScoredRule[]) {
  const forIndicator = (id: string) =>
    scored.filter(
      (r) => r.rule.indicator === id || (id === '9' && ['9a', '9b', '9c'].includes(r.rule.indicator)),
    );
  const indicators = standard.indicators.map((ind) => {
    const status = aggregateIndicator(forIndicator(ind.id));
    return {
      indicator: ind.id,
      status,
      isMetCounted: status === 'MET' && (COUNTED_INDICATORS as readonly string[]).includes(ind.id),
    };
  });
  const metCount = indicators.filter((x) => x.isMetCounted).length;
  return { indicators, metCount, readiness: readiness(metCount) };
}

/** Everything an AI rule may cite; refs outside this catalog are dropped. */
export function evidenceCatalog(i: AssessmentInput): Map<string, EvidenceRef> {
  const m = new Map<string, EvidenceRef>();
  for (const f of i.repo?.files ?? [])
    m.set(`repo:${f.path}`, {
      ref: `repo:${f.path}`,
      sourceType: 'REPO_FILE',
      path: f.path,
      sha: f.sha,
      commitSha: i.repo!.commitSha,
      visibility: 'PUBLIC',
    });
  for (const k of ['summary', 'problem', 'intendedUsers', 'license'] as const)
    if (filled(i.project[k]))
      m.set(`form:${k}`, {
        ref: `form:${k}`,
        sourceType: 'PROJECT_PROFILE',
        excerpt: String(i.project[k]).slice(0, 300),
        visibility: 'PUBLIC',
      });
  for (const s of i.project.sdgs)
    m.set(`form:sdg:${s.sdgId}`, {
      ref: `form:sdg:${s.sdgId}`,
      sourceType: 'PROJECT_PROFILE',
      excerpt: s.rationale?.slice(0, 300),
      visibility: 'PUBLIC',
    });
  for (const a of i.answers)
    if (filled(a.value))
      m.set(`answer:${a.questionId}`, {
        ref: `answer:${a.questionId}`,
        sourceType: 'ATTESTATION',
        excerpt: JSON.stringify(a.value).slice(0, 300),
        visibility: 'PRIVATE',
      });
  return m;
}

/**
 * Pure: accepts an AI rule result only with citations from the catalog. An uncited MET needs a human; an uncited
 * PARTIAL is NOT_MET.
 */
export function sanitizeAiOutcome(
  ai: {
    status: AssessmentStatus;
    confidence: 'low' | 'medium' | 'high';
    findings: string;
    evidenceRefs: string[];
    gaps: string[];
    actions: string[];
  },
  catalog: Map<string, EvidenceRef>,
): RuleOutcome {
  const evidence = [...new Set(ai.evidenceRefs)]
    .map((r) => catalog.get(r))
    .filter((e): e is EvidenceRef => !!e);
  let status = ai.status === 'NOT_ASSESSED' ? 'NOT_MET' : ai.status;
  if (evidence.length === 0 && status === 'MET') status = 'HUMAN_VERIFICATION_REQUIRED';
  if (evidence.length === 0 && status === 'PARTIAL') status = 'NOT_MET';
  const gaps =
    evidence.length === 0 && ai.status !== 'NOT_MET'
      ? [...ai.gaps, 'The AI finding cited no evidence']
      : ai.gaps;
  return { status, confidence: ai.confidence, findings: ai.findings, gaps, actions: ai.actions, evidence };
}
