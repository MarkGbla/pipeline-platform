import type { UnitOfWork } from '@pipeline/db';
import { CURRENT_STANDARD, type StandardVersion } from '@pipeline/dpg-standard';
import { authorize } from '../authz/guard';
import type { ApplicationDrafter } from '../ports/application-drafter';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import type { ApplicationService, SourceRef } from './application.service';

type Item = { questionId: string; value: unknown; sources: SourceRef[] };
type Evidence = { ref: string; label: string; text: string; kind: SourceRef['kind'] };
const MET = new Set(['MET', 'PARTIAL']);
const https = (u: unknown): u is string => typeof u === 'string' && /^https:\/\//.test(u);
const AI_QUESTIONS = new Set([
  'i1.relevance',
  'i4.core_technologies',
  'i8.open_standards',
  'i8.best_practices',
]);

/** Only refs the agent was actually given survive; an answer with none is dropped. */
export function groundDrafts(
  drafts: Awaited<ReturnType<ApplicationDrafter['draft']>>,
  evidence: Evidence[],
  allowed: Set<string>,
): Item[] {
  const byRef = new Map(evidence.map((e) => [e.ref, e]));
  return drafts.flatMap((d) => {
    const sources = [...new Set(d.refs)].flatMap((r) => {
      const e = byRef.get(r);
      return e ? [{ kind: e.kind, ref: e.ref, label: e.label }] : [];
    });
    return allowed.has(d.questionId) && sources.length && d.value.trim()
      ? [{ questionId: d.questionId, value: d.value.trim().slice(0, 8000), sources }]
      : [];
  });
}

/**
 * Application Agent workflow (P3.7). Maps verified data (profile, scan evidence, assessment results, the owner's own
 * attestation answers) to questions, then optionally asks the AI to draft long answers from that same evidence.
 * Writes go through `application.propose`, so owner-touched answers only ever get a suggestion.
 */
export function createApplicationPopulationService({
  uow,
  clock,
  application,
  drafter,
  standard = CURRENT_STANDARD,
}: {
  uow: UnitOfWork;
  clock: Clock;
  application: ApplicationService;
  drafter?: ApplicationDrafter;
  standard?: StandardVersion;
}) {
  const self = {
    /** Owner-triggered refresh (web, no AI): same mapping, same rules. */
    async refresh(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
      return self.populate(projectId);
    },

    async populate(projectId: string, opts: { correlationId?: string } = {}) {
      const [project, repos, run, answers, sdgs] = await Promise.all([
        uow.read.projects.findById(projectId),
        uow.read.github.listForProject(projectId),
        uow.read.assessment.currentRun(projectId),
        uow.read.assessment.listAnswers(projectId),
        uow.read.sdgs.list(),
      ]);
      if (!project || project.state !== 'APPROVED') return { drafted: 0, suggested: 0, skipped: 0 };
      const primary = repos.find((r) => r.isPrimary) ?? repos[0];
      const profile = (field: string, label: string): SourceRef[] => [
        { kind: 'project_profile', ref: `project:${field}`, label },
      ];
      const rules = new Map((run?.rules ?? []).map((x) => [x.ruleId, x]));
      const ruleSrc = (id: string): SourceRef => ({
        kind: 'assessment_results',
        ref: `rule:${id}`,
        label: `Assessment: ${id}`,
      });
      /** GitHub links to the files that evidence a met rule, pinned to the scanned commit. */
      const fileLinks = (ids: string[]) => {
        const out = new Map<string, SourceRef>();
        for (const id of ids) {
          const x = rules.get(id);
          if (!x || !MET.has(x.status) || !primary) continue;
          for (const { evidence: e } of x.evidence)
            if (e.sourceType === 'REPO_FILE' && e.path)
              out.set(
                `https://github.com/${primary.fullName}/blob/${e.commitSha ?? primary.defaultBranch}/${e.path}`,
                {
                  kind: 'repository_scan',
                  ref: e.ref,
                  label: e.path,
                },
              );
        }
        return out;
      };
      const links = (project.links ?? {}) as { website?: string; docs?: string; source?: string };
      const items: Item[] = [
        { questionId: 'general.name', value: project.name, sources: profile('name', 'Project name') },
        {
          questionId: 'general.short_description',
          value: project.summary,
          sources: profile('summary', 'Project summary'),
        },
        {
          questionId: 'general.category',
          value: project.category ? [project.category.toLowerCase()] : null,
          sources: profile('category', 'Project category'),
        },
        {
          questionId: 'general.website',
          value: https(links.website) ? [links.website] : null,
          sources: profile('links', 'Project links'),
        },
        {
          questionId: 'general.source_location',
          value: primary
            ? [`https://github.com/${primary.fullName}`]
            : https(links.source)
              ? [links.source]
              : null,
          sources: primary
            ? [{ kind: 'repository_scan', ref: `repo:${primary.fullName}`, label: primary.fullName }]
            : profile('links', 'Project links'),
        },
        {
          questionId: 'i1.sdgs',
          value: project.sdgs.map((s) =>
            `SDG ${s.sdgId}: ${sdgs.find((x) => x.id === s.sdgId)?.title ?? ''}`.trim(),
          ),
          sources: profile('sdgs', 'Selected SDGs'),
        },
      ];
      // shortcut: the declared license, gated on the scan finding an approved one; read the detected SPDX ids once runs store them.
      if (rules.get('I2.license_approved')?.status === 'MET' && project.license)
        items.push({
          questionId: 'i2.licenses',
          value: [project.license],
          sources: [ruleSrc('I2.license_approved')],
        });
      for (const [questionId, ids] of [
        ['i2.license_evidence', ['I2.license_file_present']],
        [
          'i5.documentation',
          ['I5.readme_present', 'I5.setup_instructions', 'I5.architecture_docs', 'I5.ai_system_card'],
        ],
      ] as const) {
        const f = fileLinks([...ids]);
        if (f.size)
          items.push({
            questionId,
            value: [...f.keys()].slice(0, 20),
            sources: [...f.values()].slice(0, 20),
          });
      }
      // The owner's own earlier answers to the same standard questions.
      for (const a of answers)
        items.push({
          questionId: a.questionId,
          value: a.value,
          sources: [
            {
              kind: 'owner_input',
              ref: `attestation:${a.questionId}`,
              label: 'Your answer in the readiness check',
            },
          ],
        });

      const out = await application.propose(projectId, items, 'system');

      if (drafter && run) {
        const evidence: Evidence[] = [
          {
            ref: 'project:summary',
            label: 'Project summary',
            text: `${project.summary ?? ''}\n${project.problem ?? ''}`,
            kind: 'project_profile' as const,
          },
          ...project.sdgs
            .filter((s) => s.rationale)
            .map((s) => ({
              ref: `project:sdg:${s.sdgId}`,
              label: `SDG ${s.sdgId} rationale`,
              text: s.rationale!,
              kind: 'project_profile' as const,
            })),
          ...run.rules
            .filter((x) => MET.has(x.status) && x.findings)
            .map((x) => ({
              ref: `rule:${x.ruleId}`,
              label: `Assessment: ${x.ruleId}`,
              text: x.findings!,
              kind: 'assessment_results' as const,
            })),
        ].slice(0, 80);
        const questions = standard.questions
          .filter((q) => AI_QUESTIONS.has(q.id))
          .map((q) => ({ id: q.id, text: q.text, help: q.help }));
        const drafts = await drafter.draft({ projectId, questions, evidence }, opts).catch(() => []); // AI off or failing: deterministic drafts stand
        const ai = await application.propose(
          projectId,
          groundDrafts(drafts, evidence, AI_QUESTIONS),
          'agent',
        );
        out.drafted += ai.drafted;
        out.suggested += ai.suggested;
        out.skipped += ai.skipped;
      }
      return out;
    },
  };
  return self;
}
export type ApplicationPopulationService = ReturnType<typeof createApplicationPopulationService>;
