import type { Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import { ForbiddenError, NotFoundError, UnauthenticatedError, ValidationError } from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import type { ApplicationService } from './application.service';

/**
 * The official DPGA portal and registry. Pipeline only links to them and compares URLs; it never calls them
 * (asserted by a test: this is the only source file allowed to name the domain).
 */
export const DPGA_PORTAL_URL = 'https://app.digitalpublicgoods.net';
const REGISTRY_HOST = 'digitalpublicgoods.net';
export const EXTERNAL_STATES = [
  'SUBMITTED',
  'IN_REVIEW',
  'CHANGES_REQUESTED',
  'DECLINED',
  'RECOGNIZED_PENDING_VERIFICATION',
] as const;
export type ExternalState = (typeof EXTERNAL_STATES)[number];
export type ExportFormat = 'md' | 'txt' | 'json';

export function isRegistryUrl(u: string) {
  try {
    const url = new URL(u);
    return (
      url.protocol === 'https:' &&
      (url.hostname === REGISTRY_HOST || url.hostname.endsWith(`.${REGISTRY_HOST}`))
    );
  } catch {
    return false;
  }
}

const show = (v: unknown) =>
  Array.isArray(v) ? v.join(', ') : v === true ? 'Yes' : v === false ? 'No' : v == null ? '' : String(v);

/** Export, self-reported external status and admin-verified recognition (P3.8). */
export function createExternalApplicationService({
  uow,
  clock,
  application,
}: {
  uow: UnitOfWork;
  clock: Clock;
  application: ApplicationService;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  /** Export and status are the owner's (the application is made in their name). */
  const owner = async (r: Repositories, actor: Actor, projectId: string) => {
    const uid = userId(actor);
    const { ctx, project } = await loadProjectForAuthz(r, actor, projectId, clock.now());
    authorize(actor, 'project.edit', ctx, { hideAs: 'not_found', notFoundCode: 'project.not_found' });
    if (!project.members.some((m) => m.userId === uid && m.role === 'OWNER'))
      throw new ForbiddenError('application.owner_only');
    return project;
  };
  const audit = (
    r: Repositories,
    actor: Actor,
    action: string,
    projectId: string,
    meta?: RequestMeta,
    summary?: object,
    reason?: string,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'project',
      targetId: projectId,
      summary,
      reason,
    });

  return {
    async export(actor: Actor, projectId: string, format: ExportFormat, meta?: RequestMeta) {
      const project = await owner(uow.read, actor, projectId);
      const a = await application.get(actor, projectId);
      const asked = a.questions.filter((q) => q.asked);
      const exportedAt = clock.now().toISOString();
      await uow.run((r) => audit(r, actor, 'application.export', projectId, meta, { format }));
      const notice = `Draft prepared in Pipeline. Pipeline is not affiliated with the DPGA and submits nothing: submit it yourself at ${DPGA_PORTAL_URL}.`;
      const filename = `${project.slug}-dpg-application.${format}`;
      if (format === 'json') {
        const body = {
          project: project.name,
          standard: a.formVersion,
          exportedAt,
          complete: a.check.complete,
          notice,
          answers: asked.map((q) => ({
            questionId: q.id,
            section: q.section,
            indicator: q.indicator,
            question: q.text,
            required: q.required,
            state: q.answer.state,
            value: q.answer.value,
            sources: q.answer.sources,
          })),
        };
        return { filename, contentType: 'application/json', content: JSON.stringify(body, null, 2) };
      }
      const md = format === 'md';
      const lines = [
        md ? `# ${project.name}: DPG application draft` : `${project.name}: DPG application draft`,
        '',
        notice,
        `Standard ${a.formVersion} · exported ${exportedAt}`,
        '',
      ];
      let section = '';
      for (const q of asked) {
        const heading =
          q.section === 'indicator'
            ? `Indicator ${q.indicator}`
            : q.section === 'general'
              ? 'General information'
              : 'Scale';
        if (heading !== section) {
          section = heading;
          lines.push(md ? `## ${heading}` : `== ${heading} ==`, '');
        }
        lines.push(md ? `### ${q.text}${q.required ? ' *' : ''}` : `${q.text}${q.required ? ' *' : ''}`);
        const v = q.answer.value;
        if (Array.isArray(v) && md) lines.push(...v.map((x) => `- ${x}`));
        else lines.push(show(v) || (md ? '_(not answered)_' : '(not answered)'));
        const src = q.answer.sources.map((s) => s.label).join('; ');
        lines.push(
          md
            ? `_${q.answer.state}${src ? ` · sources: ${src}` : ''}_`
            : `[${q.answer.state}${src ? ` · sources: ${src}` : ''}]`,
          '',
        );
      }
      return {
        filename,
        contentType: md ? 'text/markdown; charset=utf-8' : 'text/plain; charset=utf-8',
        content: lines.join('\n'),
      };
    },

    async status(actor: Actor, projectId: string) {
      const { ctx } = await loadProjectForAuthz(uow.read, actor, projectId, clock.now());
      authorize(actor, 'project.viewPrivate', ctx, {
        hideAs: 'not_found',
        notFoundCode: 'project.not_found',
      });
      const [status, verification] = await Promise.all([
        uow.read.externalApplication.status(projectId),
        uow.read.externalApplication.activeVerification(projectId),
      ]);
      return { status, verification, portalUrl: DPGA_PORTAL_URL };
    },

    async setStatus(
      actor: Actor,
      projectId: string,
      input: { state: ExternalState; submittedOn: Date; registryUrl?: string; note?: string },
      meta?: RequestMeta,
    ) {
      const uid = userId(actor);
      if (input.submittedOn > clock.now()) throw new ValidationError('application.date_in_future');
      const recognized = input.state === 'RECOGNIZED_PENDING_VERIFICATION';
      if (recognized && !(input.registryUrl && isRegistryUrl(input.registryUrl)))
        throw new ValidationError('application.registry_url_required');
      return uow.run(async (r) => {
        await owner(r, actor, projectId);
        await r.externalApplication.setStatus(projectId, {
          state: input.state,
          submittedOn: input.submittedOn,
          registryUrl: recognized ? input.registryUrl : null,
          note: input.note?.trim().slice(0, 2000) || null,
          updatedById: uid,
        });
        // Moving away from "recognized" drops any earlier verification: the badge must reflect the current claim.
        if (!recognized) await r.externalApplication.revokeVerification(projectId, uid, clock.now());
        await audit(r, actor, 'application.external_status', projectId, meta, { state: input.state });
        return { state: input.state };
      });
    },

    queue(actor: Actor) {
      authorize(actor, 'registry.verify', { now: clock.now() });
      return uow.read.externalApplication.pendingRecognition();
    },

    /** Admin + step-up: the admin opened the registry entry and it is this project. */
    async verify(actor: Actor, projectId: string, url: string, meta?: RequestMeta) {
      authorize(actor, 'registry.verify', { now: clock.now() });
      const uid = userId(actor);
      if (!isRegistryUrl(url)) throw new ValidationError('application.registry_url_required');
      return uow.run(async (r) => {
        const s = await r.externalApplication.status(projectId);
        if (!s || s.state !== 'RECOGNIZED_PENDING_VERIFICATION')
          throw new NotFoundError('application.nothing_to_verify');
        await r.externalApplication.revokeVerification(projectId, uid, clock.now());
        const v = await r.externalApplication.addVerification(projectId, url, uid);
        await audit(r, actor, 'registry.verify', projectId, meta, { url, verificationId: v.id });
        return { id: v.id };
      });
    },

    async revoke(actor: Actor, projectId: string, reason: string, meta?: RequestMeta) {
      authorize(actor, 'registry.verify', { now: clock.now() });
      const uid = userId(actor);
      if (reason.trim().length < 10) throw new ValidationError('application.reason_required');
      return uow.run(async (r) => {
        if (!(await r.externalApplication.revokeVerification(projectId, uid, clock.now())))
          throw new NotFoundError('application.not_verified');
        await audit(r, actor, 'registry.revoke', projectId, meta, undefined, reason.trim());
        return { ok: true };
      });
    },

    /** Public: "officially recognized" only with an active admin verification. */
    async recognition(slug: string) {
      const projectId = await uow.read.publicProjects.idBySlug(slug);
      const v = projectId && (await uow.read.externalApplication.activeVerification(projectId));
      return v ? { url: v.url, verifiedAt: v.verifiedAt } : null;
    },
  };
}
export type ExternalApplicationService = ReturnType<typeof createExternalApplicationService>;
