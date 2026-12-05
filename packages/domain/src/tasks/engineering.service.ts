import { createHash } from 'node:crypto';
import type { UnitOfWork } from '@pipeline/db';
import { CURRENT_STANDARD, type StandardVersion } from '@pipeline/dpg-standard';
import type { EngineeringAdvice, EngineeringAdvisor, GapDraft } from '../ports/engineering-advisor';

const GAP_STATUSES = new Set(['NOT_MET', 'PARTIAL']);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const normalizeTitle = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Stable across runs: hashed from the rule id and the standard's own wording, not the AI's (which varies). */
export const taskDedupeHash = (ruleId: string, title: string) =>
  createHash('sha256')
    .update(`${ruleId}\n${normalizeTitle(title)}`)
    .digest('hex')
    .slice(0, 32);

/**
 * Engineering Agent workflow (P2.2): after an assessment, turn each open gap into a PROPOSED task with guidance.
 * Without AI the guidance comes straight from the standard; with AI it is rewritten for this repository.
 * Rules that already have a task in play are skipped before the AI is asked (dedupe and cost).
 */
export function createEngineeringService({
  uow,
  advisor,
  standard = CURRENT_STANDARD,
}: {
  uow: UnitOfWork;
  advisor?: EngineeringAdvisor;
  standard?: StandardVersion;
}) {
  return {
    async proposeFromRun(runId: string, ctx: { correlationId?: string } = {}) {
      const run = await uow.read.assessment.runDetail(runId);
      if (!run || run.status !== 'COMPLETED' || !run.isCurrent) return { proposed: 0 };
      const active = await uow.read.tasks.activeRuleIds(run.projectId);
      const gaps = run.rules.filter(
        (x) =>
          x.applicability === 'APPLICABLE' &&
          GAP_STATUSES.has(x.status) &&
          x.ruleType !== 'human_attestation' && // owner answers, shown on the dashboard, not engineering work
          !active.has(x.ruleId),
      );
      if (!gaps.length) return { proposed: 0 };

      const drafts = gaps.flatMap((x): (GapDraft & { indicator: string; mandatory: boolean })[] => {
        const rule = standard.rules.find((r) => r.id === x.ruleId);
        const ind = standard.indicators.find((i) => i.id === rule?.indicator);
        return rule && ind
          ? [
              {
                ruleId: rule.id,
                indicator: rule.indicator,
                mandatory: rule.mandatory,
                requirement: `${ind.name}: ${ind.requirement}`,
                guidance: rule.guidance,
                evidenceNeeded: rule.evidence,
                gaps: x.gaps,
              },
            ]
          : [];
      });

      let advice: EngineeringAdvice[] = [];
      if (advisor) {
        const [project, repos] = await Promise.all([
          uow.read.projects.findById(run.projectId),
          uow.read.github.listForProject(run.projectId),
        ]);
        const primary = repos.find((r) => r.isPrimary) ?? repos[0];
        const files = primary ? (await uow.read.github.listInventory(primary.id)).map((f) => f.path) : [];
        // AI failure (or the kill switch) falls back to the standard's wording.
        advice = await advisor
          .advise({ projectId: run.projectId, summary: project?.summary ?? '', files, gaps: drafts }, ctx)
          .catch(() => []);
      }

      return uow.run(async (r) => {
        let proposed = 0;
        for (const d of drafts) {
          const a = advice.find((x) => x.ruleId === d.ruleId);
          const baseTitle = clip(d.guidance.split(/(?<=\.)\s/)[0]!, 140);
          const ind = standard.indicators.find((i) => i.id === d.indicator)!;
          const task = await r.tasks.create({
            projectId: run.projectId,
            title: a ? clip(a.title, 140) : baseTitle,
            description: a
              ? clip(a.description, 4000)
              : [d.guidance, ...d.gaps.map((g) => `- ${g}`)].join('\n'),
            guidance: {
              why: d.requirement,
              requirementRef: ind.requirementRef,
              proposedChange: a ? clip(a.proposedChange, 4000) : d.guidance,
              affectedFiles: a?.affectedFiles.slice(0, 20).map((f) => clip(f, 300)) ?? [],
              acceptanceCriteria:
                a?.acceptanceCriteria.slice(0, 10).map((c) => clip(c, 500)) ?? d.evidenceNeeded,
              evidenceNeeded: d.evidenceNeeded, // always the standard's, never the AI's
              aiWritten: !!a,
            },
            state: 'PROPOSED',
            priority: d.mandatory ? 'HIGH' : 'MEDIUM',
            skills: a?.skills.slice(0, 8).map((s) => clip(s.toLowerCase(), 40)) ?? [],
            complexity: a ? Math.min(5, Math.max(1, Math.round(a.complexity))) : null,
            labels: ['dpg-readiness', `indicator-${d.indicator}`],
            source: 'AI',
            dedupeHash: taskDedupeHash(d.ruleId, baseTitle),
            rules: [{ ruleId: d.ruleId, indicator: d.indicator }],
          });
          if (!task) continue;
          proposed++;
          await r.tasks.addEvent({
            taskId: task.id,
            kind: 'proposed',
            toState: 'PROPOSED',
            note: `Engineering Agent, assessment ${runId}`,
          });
        }
        return { proposed };
      });
    },
  };
}
export type EngineeringService = ReturnType<typeof createEngineeringService>;
