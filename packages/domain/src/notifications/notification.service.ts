import type { UnitOfWork } from '@pipeline/db';
import type { Clock } from '../ports/clock';
import type { EmailProvider } from '../ports/email';
import type { Signer } from '../ports/security';
import type { Actor } from '../shared/actor';
import { UnauthenticatedError, ValidationError } from '../shared/errors';
import {
  APPROVAL_LABEL,
  PROJECT_APPROVED,
  PROJECT_CHANGES_REQUESTED,
  PROJECT_MODERATED,
  PROJECT_REJECTED,
} from '../projects/admission.service';

export const EMAIL_SEND = 'notification.email';
export const SECURITY_EVENT = 'security.event';
type Frequency = 'IMMEDIATE' | 'DAILY' | 'WEEKLY' | 'NEVER';

/** Every notification type, with its email default. Essential types always email and can't be turned off. */
export const NOTIFICATION_TYPES = {
  'project.decision': { email: 'IMMEDIATE', essential: false },
  'assessment.completed': { email: 'DAILY', essential: false },
  'assessment.readiness_changed': { email: 'IMMEDIATE', essential: false },
  'task.assignment_requested': { email: 'IMMEDIATE', essential: false },
  'task.assignment': { email: 'IMMEDIATE', essential: false },
  'task.review_requested': { email: 'IMMEDIATE', essential: false },
  'contribution.verified': { email: 'IMMEDIATE', essential: false },
  'org.verification': { email: 'IMMEDIATE', essential: false },
  'funding.update': { email: 'IMMEDIATE', essential: false },
  'moderation.action': { email: 'IMMEDIATE', essential: true },
  'security.event': { email: 'IMMEDIATE', essential: true },
} as const satisfies Record<string, { email: Frequency; essential: boolean }>;
export type NotificationType = keyof typeof NOTIFICATION_TYPES;
export const isNotificationType = (t: string): t is NotificationType => t in NOTIFICATION_TYPES;

/** Queue a security notice for a user (call inside the unit of work that made the change). */
export const securityEvent = (
  r: Pick<import('@pipeline/db').Repositories, 'outbox'>,
  userId: string,
  kind: 'sign_in' | 'session_revoked' | 'role_changed',
  at: Date,
  extra: Record<string, string> = {},
) => {
  const id = `${kind}:${userId}:${at.getTime()}`;
  return r.outbox.add({
    type: SECURITY_EVENT,
    aggregateId: id,
    dedupeKey: `${SECURITY_EVENT}:${id}`,
    payload: { userId, kind, ...extra },
  });
};

type Payload = Record<string, unknown> & {
  rationale?: string | null;
  from?: string;
  to?: string;
  reason?: string;
};
export type Notice = {
  type: NotificationType;
  userIds: string[];
  title: string;
  body?: string;
  link: string;
  key: string;
};

/**
 * Notifications (P2.7): in-app rows plus email by preference, deduped per event and recipient.
 * Text must be safe to email: callers pass titles and links, never private evidence or credentials.
 */
export function createNotificationService({
  uow,
  email,
  appUrl,
  clock,
  signer,
  readinessThreshold = 10,
}: {
  uow: UnitOfWork;
  email?: EmailProvider;
  appUrl: string;
  clock: Clock;
  signer?: Signer;
  readinessThreshold?: number;
}) {
  const userId = (actor: Actor) => {
    if (actor.kind !== 'user') throw new UnauthenticatedError();
    return actor.userId;
  };
  const maintainers = async (projectId: string) => {
    const p = await uow.read.projects.findById(projectId);
    return {
      project: p,
      ids: p
        ? p.members.filter((m) => m.role === 'OWNER' || m.role === 'MAINTAINER').map((m) => m.userId)
        : [],
    };
  };
  /** Body link opens a confirm page; the List-Unsubscribe header URL takes RFC 8058 one-click POSTs. */
  const unsubscribeUrls = (uid: string, type: string) => {
    if (!signer)
      return { page: `${appUrl}/account/notifications`, oneClick: `${appUrl}/account/notifications` };
    const token = encodeURIComponent(signer.sign({ u: uid, t: type }, 90 * 86400));
    return {
      page: `${appUrl}/unsubscribe?token=${token}`,
      oneClick: `${appUrl}/api/v1/unsubscribe?token=${token}`,
    };
  };

  async function notify(n: Notice) {
    const def = NOTIFICATION_TYPES[n.type];
    const now = clock.now();
    return uow.run(async (r) => {
      const prefs = new Map(
        (await r.notifications.preferencesFor(n.userIds, n.type)).map((p) => [p.userId, p]),
      );
      let created = 0;
      for (const uid of new Set(n.userIds)) {
        const pref = prefs.get(uid);
        const mail: Frequency = def.essential ? 'IMMEDIATE' : (pref?.email ?? def.email);
        const inApp = def.essential || (pref?.inApp ?? true);
        if (!inApp && mail === 'NEVER') continue;
        const row = await r.notifications.create({
          recipientUserId: uid,
          type: n.type,
          title: n.title.slice(0, 200),
          body: (n.body ?? '').slice(0, 2000),
          link: n.link,
          dedupeKey: `${n.key}:${uid}`,
        });
        if (!row) continue; // already notified for this event
        created++;
        if (!inApp) await r.notifications.markRead(uid, [row.id], now); // email-only: keep it out of the unread count
        if (mail === 'IMMEDIATE')
          await r.outbox.add({ type: EMAIL_SEND, aggregateId: row.id, dedupeKey: `${EMAIL_SEND}:${row.id}` });
      }
      return { created };
    });
  }

  const decisionText = (event: string, name: string, p: Payload) => {
    switch (event) {
      case PROJECT_APPROVED:
        return {
          title: `${name}: ${APPROVAL_LABEL}`,
          body: 'A baseline assessment will appear on your dashboard shortly. This is not DPG recognition or certification.',
        };
      case PROJECT_CHANGES_REQUESTED:
        return {
          title: `${name}: changes requested`,
          body: `A reviewer asked for changes: ${p.rationale ?? ''}`,
        };
      case PROJECT_REJECTED:
        return { title: `${name}: not accepted`, body: `Reason: ${p.rationale ?? ''}` };
      case PROJECT_MODERATED:
        return {
          title: `${name}: status changed to ${p.to?.toLowerCase()}`,
          body: `Reason: ${p.reason ?? ''}`,
        };
      default:
        return null;
    }
  };

  return {
    notify,

    /** Admission and moderation decisions → project owners and maintainers. */
    async projectDecision(
      projectId: string,
      event: string,
      payload: Payload,
      key = `${event}:${projectId}:${clock.now().getTime()}`,
    ) {
      const { project, ids } = await maintainers(projectId);
      const text = project && decisionText(event, project.name, payload);
      if (!project || !text) return { created: 0 };
      return notify({
        type: 'project.decision',
        userIds: ids,
        ...text,
        link: `/workspace/projects/${projectId}`,
        key,
      });
    },

    /** Domain events → notifications (worker). Keys are derived from the event so retries never duplicate. */
    async handle(event: string, aggregateId: string, p: Payload) {
      const projectId = p.projectId as string | undefined;
      const team = projectId ? await maintainers(projectId) : null;
      const name = team?.project?.name ?? 'Your project';
      const taskLink = projectId ? `/workspace/projects/${projectId}/roadmap` : '/workspace';
      switch (event) {
        case 'assessment.updated': {
          const { readiness, previousReadiness, targetRules, runId } = p as {
            readiness: number;
            previousReadiness: number | null;
            targetRules: string[];
            runId: string;
          };
          const link = `/workspace/projects/${aggregateId}`;
          const owners = await maintainers(aggregateId);
          const pname = owners.project?.name ?? 'Your project';
          let created = 0;
          if (previousReadiness !== null && Math.abs(readiness - previousReadiness) >= readinessThreshold)
            created += (
              await notify({
                type: 'assessment.readiness_changed',
                userIds: owners.ids,
                title: `${pname}: readiness ${previousReadiness}% → ${readiness}%`,
                link,
                key: `readiness:${runId}`,
              })
            ).created;
          if (!targetRules.length)
            created += (
              await notify({
                type: 'assessment.completed',
                userIds: owners.ids,
                title: `${pname}: assessment complete (${readiness}% ready)`,
                link,
                key: `assessed:${runId}`,
              })
            ).created;
          return { created };
        }
        case 'task.assignment_requested':
          return notify({
            type: 'task.assignment_requested',
            userIds: team?.ids ?? [],
            title: `${name}: someone asked to work on a task`,
            link: taskLink,
            key: `assign-req:${aggregateId}`,
          });
        case 'task.assignment_decided':
          return notify({
            type: 'task.assignment',
            userIds: [p.userId as string],
            title: p.approved
              ? `${name}: you can start on your task`
              : `${name}: your task request was declined`,
            link: '/workspace/profile',
            key: `assign-dec:${aggregateId}`,
          });
        case 'task.review_requested':
          return notify({
            type: 'task.review_requested',
            userIds: team?.ids ?? [],
            title: `${name}: work is ready for review`,
            link: taskLink,
            key: `review:${aggregateId}:${p.at ?? ''}`,
          });
        case 'contribution.verified':
          return notify({
            type: 'contribution.verified',
            userIds: [p.userId as string],
            title: `${name}: your contribution was verified`,
            link: '/workspace/profile',
            key: `verified:${aggregateId}`,
          });
        case SECURITY_EVENT: {
          const titles: Record<string, string> = {
            sign_in: 'New sign-in to your Pipeline account',
            session_revoked: 'A session on your Pipeline account was signed out',
            role_changed: `Your role changed${p.scope ? ` in ${p.scope}` : ''}`,
          };
          return notify({
            type: 'security.event',
            userIds: [p.userId as string],
            title: titles[p.kind as string] ?? 'Security notice',
            body: 'If this wasn’t you, sign out of all sessions from your account page.',
            link: '/account',
            key: `security:${aggregateId}`,
          });
        }
        case 'moderation.action':
          return notify({
            type: 'moderation.action',
            userIds: [p.userId as string],
            title: 'A moderator acted on your content',
            body: `Reason: ${p.reason ?? ''}. You can appeal from the link below.`,
            link: `/appeals/${aggregateId}`,
            key: `moderation:${aggregateId}`,
          });
        case 'org.verification_decided': {
          const org = await uow.read.organizations.findById(aggregateId);
          const admins = (org?.memberships ?? [])
            .filter((m) => m.role === 'OWNER' || m.role === 'ADMIN')
            .map((m) => m.userId);
          const titles: Record<string, string> = {
            VERIFIED: 'is now verified',
            REJECTED: 'verification was not approved',
            INFO_REQUESTED: 'verification needs more information',
            REVOKED: 'verification was revoked',
          };
          return notify({
            type: 'org.verification',
            userIds: admins,
            title: `${org?.name ?? 'Your organization'} ${titles[p.state as string] ?? 'verification updated'}`,
            body: p.reason ? `Reason: ${p.reason}` : '',
            link: `/workspace/orgs/${aggregateId}`,
            key: `org-verification:${p.verificationId as string}:${p.state as string}`,
          });
        }
        case 'funding.updated': {
          const f = await uow.read.funding.find(aggregateId);
          if (!f) return { created: 0 };
          // Tell the other side.
          const funders = f.funderOrg.memberships.filter((m) => m.role !== 'MEMBER').map((m) => m.userId);
          const owners = f.project.members
            .filter((m) => m.role === 'OWNER' || m.role === 'MAINTAINER')
            .map((m) => m.userId);
          return notify({
            type: 'funding.update',
            userIds: p.by === 'FUNDER' ? owners : funders,
            title: `Funding for ${f.project.name} (${f.funderOrg.name}): ${String(p.kind)}`,
            body: 'Funding commitment, not a payment. Review the agreement in Pipeline.',
            link: `/workspace/funding/${aggregateId}`,
            key: `funding:${aggregateId}:${f.revision}:${String(p.kind)}`,
          });
        }
        case 'moderation.appeal_decided':
          return notify({
            type: 'moderation.action',
            userIds: [p.userId as string],
            title: p.reversed ? 'Your appeal was accepted' : 'Your appeal was reviewed: the decision stands',
            body: `Moderator note: ${p.reason ?? ''}`,
            link: `/appeals/${p.actionId as string}`,
            key: `appeal:${aggregateId}`,
          });
        default:
          return { created: 0 };
      }
    },

    /** Worker: email one notification. Idempotent per notification; suppressed addresses are skipped. */
    async sendEmail(notificationId: string) {
      const key = `n:${notificationId}`;
      if ((await uow.read.notifications.findDelivery(key))?.status === 'SENT') return 'already';
      const n = await uow.read.notifications.find(notificationId);
      const user = n && (await uow.read.notifications.recipientEmail(n.recipientUserId));
      if (!n || !user?.email || user.status !== 'ACTIVE' || !email) return 'skipped';
      const essential = NOTIFICATION_TYPES[n.type as NotificationType]?.essential ?? false;
      if (await uow.read.notifications.isSuppressed(user.email)) {
        await uow.run((r) =>
          r.notifications.recordDelivery(key, {
            toAddress: user.email!,
            subject: n.title,
            status: 'SUPPRESSED',
          }),
        );
        return 'suppressed';
      }
      const unsub = unsubscribeUrls(n.recipientUserId, n.type);
      const text = [
        n.title,
        n.body,
        `Open Pipeline: ${appUrl}${n.link}`,
        essential ? '' : `Stop these emails: ${unsub.page}`,
      ]
        .filter(Boolean)
        .join('\n\n');
      try {
        const { messageId } = await email.send({
          to: user.email,
          subject: n.title,
          text,
          headers: essential
            ? undefined
            : {
                'List-Unsubscribe': `<${unsub.oneClick}>`,
                'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
              },
        });
        await uow.run(async (r) => {
          await r.notifications.recordDelivery(key, {
            toAddress: user.email!,
            subject: n.title,
            status: 'SENT',
            providerMessageId: messageId,
          });
          await r.notifications.markEmailed([n.id], clock.now());
        });
        return 'sent';
      } catch (e) {
        await uow.run((r) =>
          r.notifications.recordDelivery(key, {
            toAddress: user.email!,
            subject: n.title,
            status: 'FAILED',
            lastError: String(e).slice(0, 1000),
          }),
        );
        throw e; // the job retries
      }
    },

    /** Worker cron: one email per user listing unread notifications they chose to get as a digest. */
    async digest(frequency: 'DAILY' | 'WEEKLY') {
      if (!email) return { sent: 0 };
      const now = clock.now();
      const windowMs = (frequency === 'DAILY' ? 1 : 7) * 86400_000;
      const pending = await uow.read.notifications.pendingSince(new Date(now.getTime() - windowMs));
      const byUser = new Map<string, typeof pending>();
      for (const n of pending) byUser.set(n.recipientUserId, [...(byUser.get(n.recipientUserId) ?? []), n]);
      let sent = 0;
      for (const [uid, items] of byUser) {
        const prefs = new Map((await uow.read.notifications.preferences(uid)).map((p) => [p.type, p.email]));
        const mine = items.filter(
          (n) => (prefs.get(n.type) ?? NOTIFICATION_TYPES[n.type as NotificationType]?.email) === frequency,
        );
        if (!mine.length) continue;
        const user = await uow.read.notifications.recipientEmail(uid);
        if (
          !user?.email ||
          user.status !== 'ACTIVE' ||
          (await uow.read.notifications.isSuppressed(user.email))
        )
          continue;
        const key = `digest:${frequency}:${uid}:${Math.floor(now.getTime() / windowMs)}`;
        if ((await uow.read.notifications.findDelivery(key))?.status === 'SENT') continue;
        const subject = `Pipeline: ${mine.length} update${mine.length === 1 ? '' : 's'}`;
        const { messageId } = await email.send({
          to: user.email,
          subject,
          text: [
            ...mine.map((n) => `- ${n.title}\n  ${appUrl}${n.link}`),
            `Change how often you get these: ${appUrl}/account/notifications`,
          ].join('\n\n'),
          headers: { 'List-Unsubscribe': `<${appUrl}/account/notifications>` },
        });
        await uow.run(async (r) => {
          await r.notifications.recordDelivery(key, {
            toAddress: user.email!,
            subject,
            status: 'SENT',
            providerMessageId: messageId,
          });
          await r.notifications.markEmailed(
            mine.map((n) => n.id),
            now,
          );
        });
        sent++;
      }
      return { sent };
    },

    // ── inbox and preferences (web)
    async inbox(actor: Actor, before?: Date) {
      const uid = userId(actor);
      const [items, unread] = await Promise.all([
        uow.read.notifications.list(uid, before),
        uow.read.notifications.unreadCount(uid),
      ]);
      return { items, unread };
    },
    unreadCount: (actor: Actor) =>
      actor.kind === 'user' ? uow.read.notifications.unreadCount(actor.userId) : Promise.resolve(0),
    async markRead(actor: Actor, ids: string[] | 'all') {
      const uid = userId(actor);
      return { updated: (await uow.run((r) => r.notifications.markRead(uid, ids, clock.now()))).count };
    },
    async preferences(actor: Actor) {
      const uid = userId(actor);
      const [rows, user] = await Promise.all([
        uow.read.notifications.preferences(uid),
        uow.read.notifications.recipientEmail(uid),
      ]);
      const byType = new Map(rows.map((p) => [p.type, p]));
      return {
        suppressed: user?.email ? await uow.read.notifications.suppression(user.email) : null,
        types: Object.entries(NOTIFICATION_TYPES).map(([type, d]) => ({
          type,
          essential: d.essential,
          inApp: d.essential || (byType.get(type)?.inApp ?? true),
          email: d.essential ? 'IMMEDIATE' : (byType.get(type)?.email ?? d.email),
        })),
      };
    },
    async setPreference(actor: Actor, type: string, p: { inApp?: boolean; email?: Frequency }) {
      const uid = userId(actor);
      if (!isNotificationType(type)) throw new ValidationError('notification.unknown_type');
      if (NOTIFICATION_TYPES[type].essential) throw new ValidationError('notification.essential');
      await uow.run((r) => r.notifications.setPreference(uid, type, p));
      return { type, ...p };
    },
    /** One-click unsubscribe from an email link (signed, no sign-in needed). */
    async unsubscribe(token: string) {
      const t = signer?.verify<{ u: string; t: string }>(token);
      if (!t || !isNotificationType(t.t) || NOTIFICATION_TYPES[t.t].essential)
        throw new ValidationError('notification.bad_token');
      await uow.run((r) => r.notifications.setPreference(t.u, t.t, { email: 'NEVER' }));
      return { type: t.t };
    },
    /** The user fixed their address and wants email again. */
    async clearSuppression(actor: Actor) {
      const user = await uow.read.notifications.recipientEmail(userId(actor));
      if (user?.email) await uow.run((r) => r.notifications.unsuppress(user.email!));
      return { ok: true };
    },
    /** Provider bounce/complaint webhook: suppress the address. */
    async recordBounce(e: { type: 'bounce' | 'complaint'; email: string; messageId?: string }) {
      await uow.run(async (r) => {
        await r.notifications.suppress(e.email, e.type.toUpperCase());
        if (e.messageId)
          await r.notifications.markDeliveryByMessageId(
            e.messageId,
            e.type === 'bounce' ? 'BOUNCED' : 'COMPLAINED',
          );
      });
      return { suppressed: true };
    },
  };
}
export type NotificationService = ReturnType<typeof createNotificationService>;
