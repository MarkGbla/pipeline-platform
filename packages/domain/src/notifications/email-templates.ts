import { renderEmail } from './email-layout';

/** The emails sent directly (not from a notification). One place, so the template preview shows what is sent. */

export const signInEmail = (url: string, identifier: string) =>
  renderEmail(
    {
      preheader: 'Your sign-in link. It works once and expires in 15 minutes.',
      heading: 'Sign in to Pipeline',
      paragraphs: ['Click the button to finish signing in. There’s no password to remember.'],
      action: { label: 'Sign in', url },
      showLink: true,
      facts: [['Requested for', new URL(url).host]],
      note: 'The link works once and expires in 15 minutes. If you didn’t try to sign in, you can ignore this email. Nobody gets in without the link.',
      footer: {
        reason: `You’re getting this because someone entered ${identifier} on the Pipeline sign-in page.`,
      },
    },
    new URL(url).origin,
  );

export const projectInviteEmail = (appUrl: string, projectName: string, role: string, token: string) =>
  renderEmail(
    {
      preheader: `Join as ${role.toLowerCase()}. The link expires in 7 days.`,
      heading: `Join the ${projectName} team`,
      paragraphs: [
        `You’ve been invited to join ${projectName} on Pipeline as ${role.toLowerCase()}. Accept and you’ll land on the project’s workspace.`,
      ],
      action: { label: 'Accept the invitation', url: `${appUrl}/invitations/${token}` },
      showLink: true,
      note: 'The link expires in 7 days. If you weren’t expecting this, you can ignore it.',
      mood: 'happy',
      footer: { reason: 'You’re getting this because someone on the project invited this address.' },
    },
    appUrl,
  );

export const orgInviteEmail = (appUrl: string, orgName: string, url: string, transfer: boolean) =>
  renderEmail(
    {
      preheader: transfer ? 'Review and accept. The link expires in 7 days.' : 'The link expires in 7 days.',
      heading: transfer ? `Take over ownership of ${orgName}` : `You’re invited to join ${orgName}`,
      paragraphs: [
        transfer
          ? `The current owner of ${orgName} wants to hand the organization over to you. As owner, you’d look after its members, verification and funding.`
          : `You’ve been invited to join ${orgName} on Pipeline. Organizations here back open-source projects with support and funding.`,
      ],
      action: { label: transfer ? 'Review the transfer' : 'Accept the invitation', url },
      showLink: true,
      note: 'The link expires in 7 days. If you weren’t expecting this, you can ignore it.',
      footer: { reason: `You’re getting this because someone at ${orgName} entered this address.` },
    },
    appUrl,
  );

export const orgAddressEmail = (appUrl: string, orgName: string, token: string) =>
  renderEmail(
    {
      preheader: 'Confirm this address to continue verification. The link expires in 3 days.',
      heading: `Confirm ${orgName}’s email address`,
      paragraphs: [
        `Someone started verifying ${orgName} on Pipeline and gave this as the organization’s official address. Confirming proves you get mail here. A Pipeline admin checks the rest of the request.`,
      ],
      action: {
        label: 'Confirm this address',
        url: `${appUrl}/org-verification/confirm?token=${encodeURIComponent(token)}`,
      },
      showLink: true,
      note: 'The link expires in 3 days. If you don’t know about this, ignore it and nothing will change.',
      footer: {
        reason: 'You’re getting this because this address was given as the organization’s official contact.',
      },
    },
    appUrl,
  );
