import type { UnitOfWork } from '@pipeline/db';
import type { EmailProvider } from '../ports/email';
import {
  APPROVAL_LABEL,
  PROJECT_APPROVED,
  PROJECT_CHANGES_REQUESTED,
  PROJECT_MODERATED,
  PROJECT_REJECTED,
} from '../projects/admission.service';

type Payload = { rationale?: string | null; from?: string; to?: string; reason?: string };

/** Owner notifications for admission and moderation decisions (worker only). */
export function createNotificationService({
  uow,
  email,
  appUrl,
}: {
  uow: Pick<UnitOfWork, 'read'>;
  email: EmailProvider;
  appUrl: string;
}) {
  const message = (event: string, name: string, p: Payload) => {
    const link = `${appUrl}/projects`;
    switch (event) {
      case PROJECT_APPROVED:
        return {
          subject: `${name}: ${APPROVAL_LABEL}`,
          text: `${name} has been ${APPROVAL_LABEL.toLowerCase()}. A baseline assessment will appear on your dashboard shortly.\n\nThis is not DPG recognition or certification.\n\n${link}`,
        };
      case PROJECT_CHANGES_REQUESTED:
        return {
          subject: `${name}: changes requested`,
          text: `A reviewer asked for changes to ${name}:\n\n${p.rationale ?? ''}\n\nUpdate the project and resubmit: ${link}`,
        };
      case PROJECT_REJECTED:
        return {
          subject: `${name}: not accepted`,
          text: `${name} was not accepted into Pipeline.\n\nReason: ${p.rationale ?? ''}\n\n${link}`,
        };
      case PROJECT_MODERATED:
        return {
          subject: `${name}: status changed to ${p.to?.toLowerCase()}`,
          text: `An administrator changed ${name} from ${p.from?.toLowerCase()} to ${p.to?.toLowerCase()}.\n\nReason: ${p.reason ?? ''}\n\n${link}`,
        };
      default:
        return null;
    }
  };

  return {
    async projectDecision(projectId: string, event: string, payload: Payload): Promise<{ sent: number }> {
      const project = await uow.read.projects.findById(projectId);
      const msg = project && message(event, project.name, payload);
      if (!project || !msg) return { sent: 0 };
      const to = await uow.read.projects.memberEmails(projectId, ['OWNER', 'MAINTAINER']);
      // shortcut: one email per recipient, no dedupe across retries; move to a notification outbox if volumes grow.
      for (const addr of to) await email.send({ to: addr, ...msg });
      return { sent: to.length };
    },
  };
}
export type NotificationService = ReturnType<typeof createNotificationService>;
