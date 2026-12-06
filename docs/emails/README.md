# Email templates

Open [`index.html`](index.html) in a browser to see every email Pipeline sends: the subject and inbox preview,
the email itself, and the plain-text version. Use the buttons at the top to switch between desktop, phone and
plain text.

The page is generated from the real templates with sample data, so it shows exactly what is sent:

- Layout: `packages/domain/src/notifications/email-layout.ts`
- Sign-in, invitations, organization address: `packages/domain/src/notifications/email-templates.ts`
- Notification emails and the summary: `renderNotificationEmail` and the titles in
  `packages/domain/src/notifications/notification.service.ts`

After changing any of them, regenerate the page and commit it with the change:

```sh
pnpm emails:gallery
```

Pip's images load from `apps/web/public/email/`, so open the page from a checkout of the repository.
