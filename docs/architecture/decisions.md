# Decision record

Phase 0 needs the product owner to confirm or replace each **proposed** default (IMPLEMENTATION_PLAN §1.2).
Code is built so every proposed default can change through configuration or an adapter, except where noted.
Status: **Proposed** (awaiting owner) · **Accepted** · **Replaced**.

## Awaiting the product owner

| Id | Decision | Proposed default | Status | Blocks |
| --- | --- | --- | --- | --- |
| D-01 | Software license | MIT, as in the legacy repo; Apache-2.0 if an explicit patent grant is wanted | Proposed | `LICENSE` file (deliberately not added yet: a license on a public repo cannot be withdrawn), DPG indicator 2 |
| D-02 | Legal owner | Christex Foundation, as in the legacy repo | Proposed | `GOVERNANCE.md` ownership line, copyright notice, indicator 3 |
| D-03 | Auth fallback | GitHub + Google OAuth; email magic link as the provider-independent path (built); generic OIDC (Keycloak) documented for self-hosters | Proposed | — (magic link already works) |
| D-04 | Privileged MFA | Pipeline-enforced TOTP step-up for platform admins | Proposed | P1 admin features |
| D-05 | AI data-handling policy | see below | Proposed | Live AI provider use |
| D-06 | Hosting | Vercel (web), EC2 (worker), Supabase Postgres, Upstash Redis fixed plan, Cloudflare email + R2, one region close to users | Proposed | staging setup, credentials |
| D-07 | Public contacts | a shared mailbox for security, conduct and privacy (e.g. `security@`, `conduct@`, `privacy@` on the owner's domain) | Proposed | `GOVERNANCE.md` contacts, `CODE_OF_CONDUCT.md` reporting |
| D-08 | Contributor activity window | 90 days, configurable per deployment | Proposed | P2 |
| D-09 | Retention periods | proposed in P4.3 with legal input | Deferred | P4.3 |

### D-05 AI data-handling policy (proposed)

- **What may be sent:** repository content and user-submitted text needed for the task, after redaction.
- **Redaction before every model call:** secrets and tokens (gitleaks-style patterns, high-entropy strings), email
  addresses and phone numbers, and anything classified Restricted. Confidential project data only for the owning
  project's own tasks.
- **Never sent:** session or OAuth tokens, API keys, other users' personal data, private evidence of other projects.
- **Provider settings:** commercial API terms with no training on inputs; shortest available retention; zero-data
  retention where the provider offers it.
- **Region:** the provider's default region unless a deployment requires data residency; self-hosters can use the
  OpenAI-compatible adapter with a local model (Ollama, vLLM) so nothing leaves their infrastructure.
- **Logging:** `AgentRun` keeps model id, token counts, latency and status, not prompts or outputs. Outputs are stored
  only as validated, structured domain results.
- **Authority:** AI drafts and recommends; humans decide (admission, assessments, submissions). Every tool action is
  re-checked against authorization and domain rules, and write-capable tools have an emergency off switch.

## Decided during Phase 0 (engineering)

| Id | Decision | Why |
| --- | --- | --- |
| E-01 | TypeScript 6.0, not 7 | typescript-eslint and eslint-config-next support `<6.1`; revisit when they support 7 |
| E-02 | Prisma 7 stable, not 8 | 8 is a release candidate |
| E-03 | Auth.js v5 beta with database sessions | Server-side revocation and role changes take effect on the next request |
| E-04 | Cloudflare Email over its REST API from the worker | Per Cloudflare's API docs the sending API works from any host with an API token, so no Worker relay is needed; adapter contract-tested against a fake, live send pending credentials |
| E-05 | RustFS for local S3, not MinIO | MinIO stopped publishing public container images; RustFS is Apache-2.0 and S3-compatible (contract tests pass) |
| E-06 | Transactional outbox → BullMQ, IDs only in payloads | No lost or duplicate jobs on crashes; no personal data or secrets in Redis |
| E-07 | DPG Standard 1.1.7 pinned by commit (`11d578e`) | 1.1.7 is approved but untagged upstream |
