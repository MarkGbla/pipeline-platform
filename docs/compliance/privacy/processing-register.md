# Record of processing and data inventory

Lawful bases and retention periods below are **proposals for legal review** (👤). Classes follow
`docs/architecture/data-flows.md`.

## Processing activities

| Activity | Data (tables) | People | Purpose | Proposed lawful basis | Recipients | Proposed retention |
| --- | --- | --- | --- | --- | --- | --- |
| Accounts and sign-in | name, email, avatar, provider account ids (`User`, `Account`); OAuth tokens (Restricted) | all users | providing the service | contract | identity providers (GitHub, Google), email provider (magic links) | life of the account; anonymized on deletion |
| Sessions | session token, user agent, step-up time (`Session`) | all users | keeping people signed in, security | contract; legitimate interest (security) | none | until expiry (30 days); expired rows purged daily |
| Magic-link tokens | email, hashed token (`VerificationToken`) | people signing in | sign-in | contract | email provider | 15 minutes; expired rows purged daily |
| Admin security | TOTP secret (encrypted), step-up time (`TotpCredential`) | admins | protecting admin actions | legitimate interest (security) | none | while the person is an admin |
| Projects and teams | project profiles, memberships, invitations (`Project`, `ProjectMembership`, `Invitation`) | owners, maintainers | admission, readiness, collaboration | contract | public (published profiles only) | life of the project; memberships removed on deletion |
| Project showcase | images and captions, demo video link (`ProjectMedia`, `Project.demoVideoUrl`); images may show people | owners, maintainers; anyone pictured | showing the project publicly | contract; the upload form tells the team to publish only images they have rights to and consent for | public (approved public projects only) | until removed by the team or a moderator; deleted from storage on removal |
| Repository data | repository metadata, file inventory, contributor GitHub logins (`Repository`, evidence) | owners, contributors | assessments, attribution | legitimate interest | GitHub (source) | while the repository is linked; removed when the App is uninstalled |
| Contributor profiles | handle, skills, interests, links, availability (`ContributorProfile`) | contributors | matching to tasks, opt-in public profile | consent for public fields; contract otherwise | public only for fields the person published | until deleted by the person or on account deletion |
| Contributions | task, PR, title, verifier, GitHub id/login (`Contribution`) | contributors | verified attribution | legitimate interest (project history) | public only with attribution opt-in | kept as project history; GitHub identity removed on deletion |
| Funding | org members' decisions, approvals, evidence, payment records (`Funding*`, `Milestone*`, `ExternalDisbursement`, `RewardCommitment`) | funder and project staff | agreements and accountability | contract; legitimate interest | the two parties | 👤 proposed 7 years after the agreement ends (financial records) |
| Org verification | official email, legal name, registration number (`OrgVerification`) | org admins | verifying funders | legitimate interest (fraud prevention) | none | life of the org + 1 year |
| Applications | draft answers, revisions, external status (`Application*`, `ExternalApplicationStatus`) | owners | preparing DPG applications | contract | none (people submit on the DPGA portal themselves) | life of the project |
| Notifications | in-app notices, email preferences, suppressions (`Notification`, `NotificationPreference`) | all users | service messages | contract; legitimate interest | email provider | 👤 proposed 1 year for notices; preferences for the life of the account |
| Project assistant | questions and answers (`AssistantMessage`) | team members | help with readiness | contract | AI provider (redacted) | 90 days (`expiresAt`), purged daily |
| Moderation | reports, actions, appeals (`AbuseReport`, `ModerationAction`, `Appeal`) | reporters, affected people | safety | legitimate interest; legal obligation where applicable | none | 👤 proposed 2 years after closure |
| Audit log | actor id, action, target, reason, hashed IP, user agent (`AuditEvent`) | staff and users acting | security and accountability | legitimate interest; legal obligation | none | 👤 proposed 2 years; append-only, kept under a pseudonymous id after deletion |
| Rate limiting | hashed IP or user id per window (`RateLimitBucket`) | everyone | abuse prevention | legitimate interest | none | 2 days, purged daily |
| Webhooks | GitHub and email-provider payloads (`WebhookDelivery`) | contributors named in events | syncing repositories, bounces | legitimate interest | none | payload dropped 30 days after processing (delivery id kept for replay protection) |
| Privacy requests | type, note, resolution (`DataRequest`) | requesters | meeting data-subject rights | legal obligation | none | 👤 proposed 3 years after closure |
| AI runs | model, tokens, latency, status (`AgentRun`): no prompts or outputs | none directly | cost and quality control | legitimate interest | none | 👤 proposed 1 year |

## Processors and transfers

| Recipient | Role | Data | Transfer safeguard (👤 confirm) |
| --- | --- | --- | --- |
| Vercel | web hosting | all web traffic | DPA + SCCs |
| AWS | worker host, secrets | job data, secrets | DPA + SCCs |
| Supabase (or other Postgres host) | database | everything stored | DPA + SCCs |
| Upstash | Redis queue | job ids and payload references (no personal content by design) | DPA + SCCs |
| Cloudflare | email delivery, object storage | email addresses, message content | DPA + SCCs |
| GitHub, Google | identity providers, repositories | sign-in data, repository data | their terms; people choose to use them |
| Anthropic (or the configured model provider) | AI processing | redacted task text | DPA + SCCs; zero retention / no training (see ai-data-policy.md) |

Self-hosters replace each processor with the documented open alternative (`docs/compliance/indicator-4.md`) and keep
their own register.

## What deletion keeps, and why

Completing a deletion request removes sign-in accounts, sessions, TOTP, profiles, contributor profile, notifications,
preferences, assistant messages and all memberships; withdraws open task requests; clears name, email and avatar;
and removes GitHub ids and logins from contributions. It keeps, under the now-anonymous user id:

- contributions and task history, because projects rely on their history and the work isn't personal once unlinked;
- decisions the person made for an organization or project (approvals, reviews, moderation), because the other
  party relies on them;
- audit events, for security and accountability, for their retention period.

A sole owner of a project or organization must hand over ownership first; the admin queue explains why.
