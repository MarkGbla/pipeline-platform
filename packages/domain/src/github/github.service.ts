import type { Repositories, UnitOfWork } from '@pipeline/db';
import { authorize } from '../authz/guard';
import type { Clock } from '../ports/clock';
import type { GitHubClient } from '../ports/github';
import type { Signer, WebhookVerifier } from '../ports/security';
import { loadProjectForAuthz } from '../projects/project.service';
import type { Actor } from '../shared/actor';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  PreconditionFailedError,
  UnauthenticatedError,
  ValidationError,
} from '../shared/errors';
import { auditActor, auditMeta, type RequestMeta } from '../shared/request-meta';
import { selectInventory } from './inventory';

export const GITHUB_WEBHOOK = 'github.webhook';
export const REPOSITORY_SYNC = 'repository.sync';
const STATE_TTL_S = 600;
const LINK_TTL_S = 1800;
const RESYNC_AFTER_MS = 24 * 3600 * 1000;
const SYSTEM: Actor = { kind: 'system', name: 'github' };

type Deps = {
  uow: UnitOfWork;
  clock: Clock;
  /** null when the GitHub App is not configured: install and sync report "not configured". */
  github: GitHubClient | null;
  signer: Signer;
  verifier?: WebhookVerifier;
  appSlug?: string;
  /** Called after a sync that changed the inventory (worker: queues reassessment). */
  /** After a sync with changes: the paths added, modified or removed since the previous sync. */
  onSynced?: (projectId: string, commitSha: string, changedPaths: string[]) => Promise<unknown>;
};

type Hook = {
  action?: string;
  installation?: { id: number; account?: { login?: string; type?: string } };
  repositories_removed?: { id: number }[];
  repositories_added?: { id: number }[];
  repository?: { id: number; full_name: string; default_branch: string; private: boolean };
  ref?: string;
  after?: string;
  issue?: { number: number; pull_request?: unknown };
  pull_request?: {
    id: number;
    number: number;
    title?: string;
    html_url?: string;
    merged?: boolean;
    body?: string | null;
    user?: { id: number; login: string; type?: string };
  };
};

const TASK_MARKER = /pipeline-task:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi;
const CLOSING_REF = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d{1,9})\b/gi;
export const taskMarker = (taskId: string) => `pipeline-task:${taskId}`;

export function createGitHubService({ uow, clock, github, signer, verifier, appSlug, onSynced }: Deps) {
  const gh = () => {
    if (!github) throw new PreconditionFailedError('github.not_configured');
    return github;
  };
  const record = (
    r: Repositories,
    actor: Actor,
    action: string,
    projectId: string,
    meta?: RequestMeta,
    summary?: object,
  ) =>
    r.audit.record({
      ...auditActor(actor),
      ...auditMeta(meta),
      action,
      targetType: 'project',
      targetId: projectId,
      summary,
    });
  const IN_REVIEW = new Set(['SUBMITTED', 'SCREENING', 'UNDER_REVIEW']);
  const requireManage = async (
    r: Pick<Repositories, 'projects' | 'organizations' | 'accessGrants'>,
    actor: Actor,
    projectId: string,
  ) => {
    const { project, ctx } = await loadProjectForAuthz(r as never, actor, projectId, clock.now());
    authorize(actor, 'project.authorizeGitHub', ctx, {
      hideAs: 'not_found',
      notFoundCode: 'project.not_found',
    });
    return project;
  };
  // Idempotent: a repeated key (redelivery, a second event in the same window) is a no-op, not an error.
  const queueSync = (r: Repositories, repositoryId: string, key: string, correlationId?: string) =>
    r.outbox.addOnce({
      type: REPOSITORY_SYNC,
      aggregateId: repositoryId,
      dedupeKey: `${REPOSITORY_SYNC}:${repositoryId}:${key}`,
      correlationId,
    });

  return {
    /** Step 1: the GitHub install URL, carrying a signed state bound to this user and project. */
    async installUrl(actor: Actor, projectId: string) {
      await requireManage(uow.read, actor, projectId);
      if (!appSlug) throw new PreconditionFailedError('github.not_configured');
      const state = signer.sign({ p: projectId, u: actor.kind === 'user' ? actor.userId : '' }, STATE_TTL_S);
      return {
        url: `https://github.com/apps/${appSlug}/installations/new?state=${encodeURIComponent(state)}`,
      };
    },

    /**
     * Step 2 (callback): verifies the state, then proves the user can access the installation's repos with the
     * one-time OAuth code. Returns the repos they may link plus a short-lived signed link token.
     */
    async completeInstall(actor: Actor, input: { state: string; code: string; installationId: number }) {
      const st = signer.verify<{ p: string; u: string }>(input.state);
      if (!st || actor.kind !== 'user' || st.u !== actor.userId)
        throw new ForbiddenError('github.invalid_state');
      await requireManage(uow.read, actor, st.p);
      const client = gh();
      const [installation, accessible, repos] = await Promise.all([
        client.getInstallation(input.installationId),
        client.userAccessibleRepositoryIds(input.code, input.installationId),
        client.listInstallationRepositories(input.installationId),
      ]);
      if (!installation || installation.suspended)
        throw new PreconditionFailedError('github.installation_unavailable');
      const allowed = new Set(accessible);
      const available = repos.filter((r) => allowed.has(r.id));
      if (available.length === 0) throw new ForbiddenError('github.no_accessible_repositories');
      const linkToken = signer.sign(
        { p: st.p, u: actor.userId, i: input.installationId, r: available.map((r) => r.id) },
        LINK_TTL_S,
      );
      return { projectId: st.p, linkToken, repositories: available };
    },

    /** Step 3: link the chosen repositories (at most one primary) and queue their first sync. */
    async linkRepositories(
      actor: Actor,
      projectId: string,
      linkToken: string,
      repoIds: number[],
      primaryRepoId: number | undefined,
      meta?: RequestMeta,
    ) {
      const t = signer.verify<{ p: string; u: string; i: number; r: number[] }>(linkToken);
      if (!t || t.p !== projectId || actor.kind !== 'user' || t.u !== actor.userId)
        throw new ForbiddenError('github.invalid_link_token');
      if (repoIds.length === 0 || repoIds.length > 20 || repoIds.some((id) => !t.r.includes(id)))
        throw new ValidationError('github.repositories');
      if (primaryRepoId !== undefined && !repoIds.includes(primaryRepoId))
        throw new ValidationError('github.primary');
      const client = gh();
      const installation = await client.getInstallation(t.i);
      if (!installation) throw new PreconditionFailedError('github.installation_unavailable');
      const repos = (await client.listInstallationRepositories(t.i)).filter((r) => repoIds.includes(r.id));
      return uow.run(async (r) => {
        await requireManage(r, actor, projectId);
        const inst = await r.github.upsertInstallation({
          installationId: t.i,
          accountLogin: installation.accountLogin,
          accountType: installation.accountType,
          suspended: installation.suspended,
        });
        const hasPrimary = (await r.github.listForProject(projectId)).some((x) => x.isPrimary);
        const linked: string[] = [];
        for (const repo of repos) {
          const existing = await r.github.findRepositoryByGitHubId(repo.id);
          if (existing) {
            if (existing.projectId !== projectId)
              throw new ConflictError('github.repository_linked_elsewhere');
            continue;
          }
          const row = await r.github.linkRepository({
            githubRepoId: repo.id,
            installationRowId: inst.id,
            projectId,
            fullName: repo.fullName,
            defaultBranch: repo.defaultBranch,
            private: repo.private,
            isPrimary: !hasPrimary && (primaryRepoId ?? repoIds[0]) === repo.id,
          });
          await queueSync(r, row.id, 'initial', meta?.correlationId);
          linked.push(row.id);
        }
        await record(r, actor, 'project.github.link', projectId, meta, {
          repositories: repos.map((x) => x.fullName),
        });
        return { linked: linked.length };
      });
    },

    async listRepositories(actor: Actor, projectId: string) {
      await requireManage(uow.read, actor, projectId);
      return (await uow.read.github.listForProject(projectId)).map(
        ({ installation: _i, githubRepoId: _g, ...r }) => r,
      );
    },

    async unlink(actor: Actor, projectId: string, repositoryId: string, meta?: RequestMeta) {
      await uow.run(async (r) => {
        const project = await requireManage(r, actor, projectId);
        // The reviewer judges the screening of this repository; it stays linked until the decision.
        if (IN_REVIEW.has(project.state)) throw new ConflictError('repository.locked_in_review');
        if (!(await r.github.unlink(projectId, repositoryId)))
          throw new NotFoundError('repository.not_found');
        await record(r, actor, 'project.github.unlink', projectId, meta, { repositoryId });
      });
    },

    /** Owner-triggered resync of a healthy repository. */
    async requestSync(actor: Actor, projectId: string, repositoryId: string, meta?: RequestMeta) {
      await uow.run(async (r) => {
        await requireManage(r, actor, projectId);
        const repo = await r.github.findRepository(repositoryId);
        if (!repo || repo.projectId !== projectId) throw new NotFoundError('repository.not_found');
        if (repo.connectionHealth !== 'HEALTHY') throw new PreconditionFailedError('repository.unhealthy');
        await queueSync(
          r,
          repositoryId,
          `manual:${Math.floor(clock.now().getTime() / 60_000)}`,
          meta?.correlationId,
        );
      });
      return { queued: true };
    },

    /** Webhook intake: verify the signature over the raw body, dedupe by delivery id, queue, answer fast. */
    async receiveWebhook(
      rawBody: string,
      h: { signature: string | null; event: string | null; deliveryId: string | null },
    ) {
      if (!verifier?.verify(rawBody, h.signature)) throw new UnauthenticatedError('github.bad_signature');
      if (!h.event || !h.deliveryId) throw new ValidationError('github.missing_headers');
      let payload: unknown;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        throw new ValidationError('github.bad_payload');
      }
      return uow.run(async (r) => {
        const id = await r.github.insertDelivery({
          deliveryId: h.deliveryId!,
          event: h.event!,
          payload: payload as never,
        });
        if (!id) return { duplicate: true };
        await r.outbox.add({ type: GITHUB_WEBHOOK, aggregateId: id, dedupeKey: `${GITHUB_WEBHOOK}:${id}` });
        return { duplicate: false };
      });
    },

    /** Worker: applies one stored delivery. Unknown events are recorded and ignored. */
    async processWebhook(deliveryRowId: string) {
      const d = await uow.read.github.findDelivery(deliveryRowId);
      if (!d || d.status === 'PROCESSED') return 'skipped' as const;
      const p = (d.payload ?? {}) as Hook;
      const now = clock.now();
      await uow.run(async (r) => {
        const instId = p.installation?.id;
        const reposOfInstallation = async () =>
          instId ? (await r.github.listForInstallation(instId)).map((x) => x.id) : [];
        if (d.event === 'installation' && instId) {
          if (p.action === 'deleted') {
            await r.github.setInstallationState(instId, { deletedAt: now });
            await r.github.markUnhealthy(await reposOfInstallation(), 'installation_removed');
          } else if (p.action === 'suspend') {
            await r.github.setInstallationState(instId, { suspendedAt: now });
            await r.github.markUnhealthy(await reposOfInstallation(), 'installation_suspended');
          } else if (p.action === 'unsuspend') {
            await r.github.setInstallationState(instId, { suspendedAt: null });
            for (const id of await reposOfInstallation()) await r.github.markHealthy(id);
          }
        } else if (d.event === 'installation_repositories') {
          for (const { id } of p.repositories_removed ?? []) {
            const repo = await r.github.findRepositoryByGitHubId(id);
            if (repo) await r.github.markUnhealthy([repo.id], 'access_removed');
          }
          for (const { id } of p.repositories_added ?? []) {
            const repo = await r.github.findRepositoryByGitHubId(id);
            if (repo && repo.healthReason === 'access_removed') {
              await r.github.markHealthy(repo.id);
              await queueSync(r, repo.id, `readded:${d.id}`);
            }
          }
        } else if (d.event === 'repository' && p.repository) {
          const repo = await r.github.findRepositoryByGitHubId(p.repository.id);
          if (repo) {
            if (p.action === 'deleted' || p.action === 'archived')
              await r.github.markUnhealthy([repo.id], `repository_${p.action}`);
            else
              await r.github.updateRepoMeta(repo.id, {
                fullName: p.repository.full_name,
                defaultBranch: p.repository.default_branch,
                private: p.repository.private,
              });
          }
        } else if (d.event === 'push' && p.repository && p.after) {
          const repo = await r.github.findRepositoryByGitHubId(p.repository.id);
          if (
            repo?.connectionHealth === 'HEALTHY' &&
            p.ref === `refs/heads/${repo.defaultBranch}` &&
            p.after !== repo.lastSyncedCommitSha
          ) {
            await queueSync(r, repo.id, p.after);
          }
        } else if (d.event === 'issues' && p.repository && p.issue && !p.issue.pull_request) {
          // Hint only: closing an issue never marks a rule met; maintainers still review the work.
          const repo = await r.github.findRepositoryByGitHubId(p.repository.id);
          const task = repo && (await r.tasks.findByIssue(repo.id, p.issue.number));
          if (task && (p.action === 'closed' || p.action === 'reopened'))
            await r.tasks.addEvent({
              taskId: task.id,
              kind: `github.issue_${p.action}`,
              note: `#${p.issue.number}`,
            });
        } else if (
          d.event === 'pull_request' &&
          p.repository &&
          p.pull_request &&
          p.action === 'closed' &&
          p.pull_request.merged
        ) {
          const repo = await r.github.findRepositoryByGitHubId(p.repository.id);
          if (repo) {
            const body = (p.pull_request.body ?? '').slice(0, 20_000);
            const taskIds = new Set([...body.matchAll(TASK_MARKER)].map((m) => m[1]!.toLowerCase()));
            for (const [, n] of body.matchAll(CLOSING_REF)) {
              const t = await r.tasks.findByIssue(repo.id, Number(n));
              if (t) taskIds.add(t.id);
            }
            let linked = false;
            for (const id of taskIds) {
              const t = await r.tasks.find(id);
              if (t?.projectId !== repo.projectId) continue; // a marker can't link another project's task
              linked = true;
              if (await r.tasks.addPr(t.id, p.pull_request.number))
                await r.tasks.addEvent({
                  taskId: t.id,
                  kind: 'github.pr_merged',
                  note: `#${p.pull_request.number}`,
                });
            }
            // A merged PR outside any task is credited on its own (the merge is the maintainer's review). Task-linked
            // PRs are credited when the task is accepted. Unique (project, PR) stops redeliveries inflating it.
            const author = p.pull_request.user;
            const project = await r.projects.findById(repo.projectId);
            if (!linked && author && author.type !== 'Bot' && project?.state === 'APPROVED') {
              const ghId = BigInt(author.id);
              const userId = await r.contributors.userByGitHubId(ghId);
              await r.contributors.createContribution({
                projectId: repo.projectId,
                contributorUserId: userId,
                githubUserId: ghId,
                githubLogin: author.login,
                githubPrId: BigInt(p.pull_request.id),
                type: 'CODE',
                title: (p.pull_request.title ?? `Pull request #${p.pull_request.number}`).slice(0, 300),
                evidence: [
                  { kind: 'pr', ref: p.pull_request.html_url ?? `${repo.fullName}#${p.pull_request.number}` },
                ],
                status: userId ? 'VERIFIED' : 'UNCLAIMED',
                verifiedAt: now,
              });
            }
          }
        }
        // Pull requests and issues change the public activity snapshot without a push: refresh it through a sync.
        // shortcut: one refresh per repo per 10 minutes, so later events in the same window wait for the next one.
        if (
          (d.event === 'pull_request' || d.event === 'issues') &&
          p.repository &&
          ['opened', 'closed', 'reopened'].includes(p.action ?? '')
        ) {
          const repo = await r.github.findRepositoryByGitHubId(p.repository.id);
          if (repo?.connectionHealth === 'HEALTHY' && !repo.private)
            await queueSync(r, repo.id, `activity:${Math.floor(now.getTime() / 600_000)}`);
        }
        await r.github.finishDelivery(d.id, 'PROCESSED');
      });
      return 'processed' as const;
    },

    /**
     * Worker: bounded ingestion of one repository's default branch. Skips unhealthy repos and unchanged heads;
     * downloads only files whose blob sha changed.
     */
    async syncRepository(
      repositoryId: string,
      { notify = true }: { notify?: boolean } = {},
    ): Promise<'synced' | 'unchanged' | 'skipped' | 'unhealthy'> {
      const repo = await uow.read.github.findRepository(repositoryId);
      if (
        !repo ||
        repo.connectionHealth !== 'HEALTHY' ||
        repo.installation.deletedAt ||
        repo.installation.suspendedAt ||
        !github
      )
        return 'skipped';
      const instId = repo.installation.installationId;
      const live = await github.getRepository(instId, repo.fullName);
      if (!live) {
        await uow.run((r) => r.github.markUnhealthy([repo.id], 'repository_inaccessible'));
        return 'unhealthy';
      }
      if (
        live.fullName !== repo.fullName ||
        live.defaultBranch !== repo.defaultBranch ||
        live.private !== repo.private
      ) {
        await uow.run((r) =>
          r.github.updateRepoMeta(repo.id, {
            fullName: live.fullName,
            defaultBranch: live.defaultBranch,
            private: live.private,
          }),
        );
      }
      // Public repositories only: a private repo's commit messages and issue titles must never reach a public page.
      // A failed snapshot keeps the previous one; it must not block the inventory sync that assessments depend on.
      if (!live.private) {
        const activity = await Promise.resolve()
          .then(() => github.getActivity(instId, live.fullName, live.defaultBranch))
          .catch(() => null);
        if (activity) await uow.run((r) => r.github.setActivity(repo.id, activity, clock.now()));
      }
      if (!live.headSha) return 'unchanged'; // empty repository
      if (live.headSha === repo.lastSyncedCommitSha) return 'unchanged';
      const { entries } = await github.getTree(instId, live.fullName, live.headSha);
      const picked = selectInventory(entries);
      const known = await uow.read.github.inventoryShas(repo.id);
      const [owner, name] = live.fullName.split('/') as [string, string];
      const contents = new Map<string, string | null>();
      for (const f of picked) {
        if (f.fetchContent && known.get(f.path) !== f.sha) {
          contents.set(
            f.path,
            await github.getFileContent({
              installationId: instId,
              owner,
              repo: name,
              path: f.path,
              ref: live.headSha,
            }),
          );
        }
      }
      await uow.run(async (r) => {
        for (const f of picked) {
          const changed = contents.has(f.path);
          if (!changed && known.get(f.path) === f.sha) continue;
          await r.github.upsertInventory(repo.id, {
            path: f.path,
            sha: f.sha,
            size: f.size,
            classification: f.classification,
            content: changed ? contents.get(f.path)! : null,
            lastSeenCommit: live.headSha!,
          });
        }
        await r.github.pruneInventory(
          repo.id,
          picked.map((f) => f.path),
        );
        await r.github.markSynced(repo.id, live.headSha!, clock.now());
      });
      // Changed = new or different blob sha, plus files that disappeared. Truncation can't hide changes: this is the tree diff.
      const pickedPaths = new Set(picked.map((f) => f.path));
      const changedPaths = [
        ...picked.filter((f) => known.get(f.path) !== f.sha).map((f) => f.path),
        ...[...known.keys()].filter((p) => !pickedPaths.has(p)),
      ];
      if (notify && changedPaths.length) await onSynced?.(repo.projectId, live.headSha, changedPaths);
      return 'synced';
    },

    /** Worker: sync every healthy repository of a project before an assessment run. Silent: that run assesses the result. */
    async syncProject(projectId: string) {
      for (const repo of await uow.read.github.listForProject(projectId)) {
        if (repo.connectionHealth === 'HEALTHY') await this.syncRepository(repo.id, { notify: false });
      }
    },

    /**
     * Worker: publish a task as an issue on the project's primary repository. Idempotent: the body carries a
     * hidden marker that is looked up first, so a retried job never creates a second issue.
     */
    async publishTaskIssue(taskId: string): Promise<'published' | 'already' | 'not_permitted' | 'skipped'> {
      const task = await uow.read.tasks.find(taskId);
      if (!task) return 'skipped';
      if (task.githubIssueNumber) return 'already';
      if (!(await uow.read.tasks.getSetting(task.projectId))?.issuePublishingAuthorizedAt)
        return 'not_permitted';
      const repos = await uow.read.github.listForProject(task.projectId);
      const repo =
        repos.find((x) => x.isPrimary && x.connectionHealth === 'HEALTHY') ??
        repos.find((x) => x.connectionHealth === 'HEALTHY');
      const client = gh();
      if (!repo) throw new PreconditionFailedError('github.no_healthy_repository');
      const full = await uow.read.github.findRepository(repo.id);
      const instId = full!.installation.installationId;
      const inst = await client.getInstallation(instId);
      if (inst?.permissions.issues !== 'write') {
        await uow.run((r) =>
          r.tasks.addEvent({
            taskId,
            kind: 'github.publish_blocked',
            note: 'The GitHub App needs the issues: write permission',
          }),
        );
        return 'not_permitted';
      }
      const marker = taskMarker(task.id);
      let number = await client.findIssueByMarker(instId, repo.fullName, marker);
      if (!number) {
        const g = (task.guidance ?? {}) as { acceptanceCriteria?: string[]; evidenceNeeded?: string[] };
        const body = [
          task.description,
          g.acceptanceCriteria?.length
            ? `### Acceptance criteria\n${g.acceptanceCriteria.map((c) => `- [ ] ${c}`).join('\n')}`
            : '',
          `Linked DPG Standard rules: ${task.indicators.map((i) => i.ruleId).join(', ') || 'none'}`,
          `<!-- ${marker} -->`,
        ]
          .filter(Boolean)
          .join('\n\n');
        number = (await client.createIssue(instId, repo.fullName, { title: task.title, body, labels: [] }))
          .number;
      }
      await uow.run(async (r) => {
        if ((await r.tasks.setIssue(task.id, repo.id, number)).count)
          await r.tasks.addEvent({ taskId, kind: 'github.issue_published', note: `#${number}` });
      });
      return 'published';
    },

    /** Cron: catches missed webhooks (removed access, deleted installs) and queues stale resyncs. */
    async reconcile() {
      if (!github) return { checked: 0 };
      let checked = 0;
      for (const instId of await uow.read.github.activeInstallations()) {
        checked++;
        const installation = await github.getInstallation(instId);
        const linked = await uow.read.github.listForInstallation(instId);
        if (!installation) {
          await uow.run(async (r) => {
            await r.github.setInstallationState(instId, { deletedAt: clock.now() });
            await r.github.markUnhealthy(
              linked.map((x) => x.id),
              'installation_removed',
            );
          });
          continue;
        }
        const visible = new Set((await github.listInstallationRepositories(instId)).map((x) => x.id));
        await uow.run(async (r) => {
          const lost = linked.filter((x) => !visible.has(x.githubRepoId)).map((x) => x.id);
          if (lost.length) await r.github.markUnhealthy(lost, 'access_removed');
          for (const x of linked.filter((l) => visible.has(l.githubRepoId))) {
            if (x.connectionHealth !== 'HEALTHY' && x.healthReason === 'access_removed')
              await r.github.markHealthy(x.id);
          }
        });
      }
      const stale = (await uow.read.github.listHealthy()).filter(
        (x) => !x.lastSyncedAt || clock.now().getTime() - x.lastSyncedAt.getTime() > RESYNC_AFTER_MS,
      );
      const day = clock.now().toISOString().slice(0, 10);
      await uow.run(async (r) => {
        for (const x of stale) await queueSync(r, x.id, `daily:${day}`);
      });
      await uow.run((r) =>
        r.audit.record({
          ...auditActor(SYSTEM),
          action: 'github.reconcile',
          targetType: 'system',
          targetId: 'github',
          summary: { checked, resyncs: stale.length },
        }),
      );
      return { checked, resyncs: stale.length };
    },
  };
}
export type GitHubService = ReturnType<typeof createGitHubService>;
