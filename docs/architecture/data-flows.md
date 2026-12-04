# Data flows and classification v1

## Classification

| Class | Meaning | Examples | Handling |
| --- | --- | --- | --- |
| Public | Meant to be published | SDG list, published project profiles, DPG standard text | No restriction |
| Internal | Not secret, not for publication | job metadata, agent token counts, feature flags | Authenticated access |
| Confidential | Personal data or private project data | email, name, avatar, OAuth account ids, private evidence, draft applications | Access by owner and authorized roles only; never sent to AI without redaction; export/delete on request |
| Restricted | Credentials and keys | session tokens, OAuth tokens, `AUTH_SECRET`, API keys, GitHub App key | Secret stores only; never logged, never in payloads or prompts |

## Personal-data flows

| Flow | Data | From → to | Purpose / basis (to confirm in P4.3) | Stored where | Class |
| --- | --- | --- | --- | --- | --- |
| Sign-in (GitHub/Google) | name, email, avatar, provider account id, OAuth tokens | provider → web | account creation / contract | `User`, `Account` (Postgres) | Confidential; tokens Restricted |
| Sign-in (magic link) | email address, one-time token | user → web → email provider → user | account creation / contract | `VerificationToken` (hashed, 15 min) | Confidential |
| Sessions | session token, user id, expiry | web ↔ browser cookie | keeping you signed in | `Session` (Postgres) | Restricted |
| GitHub App (P1) | repository metadata, file contents, contributor logins | GitHub → worker | assessments, attribution / legitimate interest | Postgres + object storage | Confidential (public repos still personal data) |
| Notifications | email address, message content | worker/web → Cloudflare Email or SMTP | service messages / contract | provider logs (provider retention) | Confidential |
| AI processing | text submitted for drafting/assessment, after redaction | worker → model provider (Anthropic or self-hosted) | drafting and assessment / legitimate interest | not stored by Pipeline beyond results; `AgentRun` keeps metadata only | Confidential in, Internal metadata |
| Evidence uploads (P2) | files | browser → object storage (presigned) | evidence for assessments | R2 / S3-compatible bucket (private) | Confidential |
| Audit log | actor id, action, target id, small summary | services → Postgres | security and accountability / legal obligation, legitimate interest | `AuditEvent` (append-only) | Internal / Confidential |
| Logs | correlation ids, job ids, error messages (no bodies, no tokens) | web/worker → log sink | operations | Vercel logs, CloudWatch | Internal |

## Processors (to confirm with agreements)

Vercel (hosting), AWS (worker host, SSM), Supabase or other Postgres host, Upstash (Redis), Cloudflare (email,
R2), GitHub (identity, repositories), Google (identity), Anthropic (AI). Self-hosters can replace each with the
documented open alternative (see `docs/compliance/indicator-4.md`).

## Open items

Retention periods, lawful bases and transfer safeguards are proposed in P4.3 with legal input. Until then, no data is
collected beyond what sign-in and the reference flow need.
