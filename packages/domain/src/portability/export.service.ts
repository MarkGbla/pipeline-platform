import type { UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { ForbiddenError, UnauthenticatedError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';

type Cell = string | number | boolean | null | (string | number)[];
const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x))) as unknown;

/** RFC 4180 CSV; arrays joined with `;`. Cells starting with = + - @ are prefixed so spreadsheets don't run them. */
export function toCsv(rows: Record<string, Cell>[]) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]!);
  const cell = (v: Cell) => {
    let s = v == null ? '' : Array.isArray(v) ? v.join(';') : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return (
    [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c] ?? null)).join(','))].join('\r\n') + '\r\n'
  );
}

/** Data portability (P4.4): open datasets of public data, and the owner's full project export. */
export function createExportService({
  uow,
  clock,
  appUrl = '',
}: {
  uow: UnitOfWork;
  clock: Clock;
  /** Base for the image links in the project export; relative links when empty. */
  appUrl?: string;
}) {
  return {
    async dataset(kind: 'projects' | 'assessments' | 'tasks'): Promise<Record<string, Cell>[]> {
      if (kind === 'tasks')
        return (await uow.read.contributors.openTasks({})).map((t) => ({
          project_slug: t.project.slug,
          title: t.title,
          priority: t.priority,
          skills: t.skills,
          labels: t.labels,
          indicators: [...new Set(t.indicators.map((i) => i.indicator))],
          complexity: t.complexity,
          created_at: t.createdAt.toISOString(),
        }));
      const projects = await uow.read.publicProjects.dataset();
      if (kind === 'assessments')
        return projects.flatMap((p) => {
          const run = p.assessmentRuns[0];
          return run
            ? run.indicators.map((i) => ({
                project_slug: p.slug,
                standard_version: run.standardVersion,
                assessed_at: iso(run.completedAt),
                indicator: i.indicator,
                status: i.status,
              }))
            : [];
        });
      return projects.map((p) => {
        const run = p.assessmentRuns[0];
        const links = (p.links ?? {}) as { website?: string; source?: string };
        return {
          slug: p.slug,
          name: p.name,
          summary: p.summary,
          category: p.category,
          maturity: p.maturity,
          license: p.license,
          website: links.website ?? null,
          source: links.source ?? null,
          sdgs: p.sdgs.map((s) => s.sdgId),
          owner_org: p.ownerOrg?.name ?? null,
          approved_at: iso(p.approvedAt),
          readiness: run?.readiness ?? null,
          met_indicators: run?.metCount ?? null,
          assessed_at: iso(run?.completedAt),
          standard_version: run?.standardVersion ?? null,
        };
      });
    },

    /** Owner only: everything about one project, private parts included, to move it to another deployment. */
    async projectExport(actor: Actor, projectId: string, meta?: RequestMeta) {
      if (actor.kind !== 'user') throw new UnauthenticatedError();
      const { ctx, project } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      if (!project.members.some((m) => m.userId === actor.userId && m.role === 'OWNER'))
        throw new ForbiddenError('export.owner_only');
      const [data, media] = await Promise.all([
        uow.read.portability.projectBundle(projectId),
        uow.read.projectMedia.list(projectId),
      ]);
      await uow.run((r) =>
        r.audit.record({
          ...auditActor(actor),
          ...auditMeta(meta),
          action: 'project.exported',
          targetType: 'project',
          targetId: projectId,
        }),
      );
      return {
        format: 'pipeline-project/1',
        exportedAt: clock.now().toISOString(),
        ...(json(data) as object),
        // Images are linked, not embedded: a dozen of them would push the file past serverless response limits.
        // The links need the owner's session (they serve private previews too).
        showcase: {
          demoVideoUrl: data.project?.demoVideoUrl ?? null,
          media: media.map((m) => ({
            id: m.id,
            kind: m.kind,
            caption: m.caption,
            position: m.position,
            width: m.width,
            height: m.height,
            contentType: 'image/webp',
            createdAt: m.createdAt.toISOString(),
            url: `${appUrl.replace(/\/$/, '')}/api/v1/projects/${projectId}/media/${m.id}`,
          })),
        },
      };
    },
  };
}
export type ExportService = ReturnType<typeof createExportService>;
