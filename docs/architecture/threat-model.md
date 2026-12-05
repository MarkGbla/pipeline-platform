# Threat model v2 (STRIDE)

Scope: the system as built at the end of Phase 3, reviewed in P4.1 against every threat PRD §12.2 names. Review it
again whenever a new trust boundary appears (new provider, new public endpoint, new AI capability).
Status: ✅ in place · 🟡 partial (residual risk stated) · 👤 needs a person (outside the codebase).

## Trust boundaries

1. Browser ↔ web app, over HTTPS with a database-session cookie. Every response carries a nonce CSP and secure headers.
2. Web app / worker ↔ Postgres and Redis, over TLS, using least-privilege roles.
3. Worker ↔ third parties: GitHub API, email provider, AI model provider, object storage.
4. GitHub and the email provider → webhook endpoints: unauthenticated network, authenticated by HMAC.
5. Untrusted content → AI agents: repository files and paths, issue and PR titles, owner and funder text.
6. CI/CD → registries and hosts: GitHub Actions, GHCR, AWS SSM.
7. Funding records: two organizations act on one proposal; money never moves through Pipeline.

## Threats

| # | Threat (PRD §12.2) | STRIDE | Mitigations | Status |
| --- | --- | --- | --- | --- |
| T1 | **Cross-tenant access** | I, E | Every service call takes an `Actor`; `authorize(actor, capability, ctx)` fails closed and hides unauthorized resources as `not_found`; funding uses `fundingSides` (a proposal doesn't exist for non-parties); ownership checks live in services, never routes; tests per capability and per service (strangers get 404) | ✅ |
| T2 | **OAuth account takeover** | S | No dangerous email account linking (tested); GitHub login asks only `read:user user:email`; repository access goes through a separate GitHub App; revocable database sessions; magic links expire in 15 min and are single use; admin actions need TOTP step-up | ✅ |
| T3 | **CSRF** | T | `proxy.ts` refuses cross-site state changes on `/api/*` (`Sec-Fetch-Site: cross-site` or a foreign `Origin`); signed callbacks (webhooks, RFC 8058 unsubscribe) and Auth.js (own CSRF token) are the only exceptions; `SameSite=Lax` `__Host-` cookie; JSON-only bodies | ✅ |
| T4 | **XSS** | T, I | React output encoding; no `dangerouslySetInnerHTML`; no markdown rendering; nonce + `strict-dynamic` CSP (no inline script, `javascript:` URLs blocked), `object-src 'none'`, `base-uri 'self'`; every user URL field accepts only http(s) (tested; `z.url()` alone accepts `javascript:`) | 🟡 `style-src` still allows inline styles; links stored before P4.1 were not re-validated (CSP blocks them) |
| T5 | **Injection** (SQL, command, template) | T | Prisma parameterized queries; raw SQL only as tagged templates; Zod at every API boundary; no shell-outs with user input | ✅ |
| T6 | **Webhook spoofing/replay** | S, T | HMAC-SHA256 over the raw body with constant-time compare (GitHub and email); `WebhookDelivery` unique on delivery id drops replays; processing is idempotent | ✅ GitHub sends no timestamp, so replay protection is the delivery-id dedupe |
| T7 | **Privilege escalation** | E | Roles stored server-side and re-read per request; capability matrix tested cell by cell; the MODERATOR role grants nothing (admins only); role changes audited; app DB role cannot change audit history | ✅ |
| T8 | **Malicious attachments** | T, D | No file uploads ship in the MVP: evidence and submissions are https links, opened with `rel="noopener noreferrer nofollow"` | ✅ by omission; the presigned-upload design (type, size, scan) applies if uploads are added |
| T9 | **Repository prompt injection** | T, E | Every user- or repository-supplied string (file paths, gap text, issue/PR titles, criteria, evidence labels) is inside an `<untrusted>` block that strips our closers and system/instruction tags; agents have **no tools** (asserted by a test) and return Zod-checked output only; outputs are advisory: humans decide, and services drop ids/refs that don't exist (`groundAnswer`, `groundDrafts`, `normalizeSuggestions`); red-team suite covers injection, exfiltration and the kill switch for every agent | ✅ |
| T10 | **Model data leakage** | I | Secrets, tokens and emails redacted before model calls; `AgentRun` logs metadata, not prompts; mock/self-hosted model option; provider retention settings | 🟡 provider zero-retention must be set per deployment (P4.3) 👤 |
| T11 | **Supply-chain compromise** | T | Frozen lockfile; pinned versions; pnpm build-script allowlist; gitleaks, pnpm audit, OSV, CodeQL, SBOM on every PR; cosign-signed worker images; OIDC instead of static cloud keys | ✅ |
| T12 | **Funding fraud** | S, T, R | No payment code or SDK (asserted by a test); money as integer minor units with exact allocation; only verified funder orgs (admin-verified) can propose; both parties approve the same version hash before activation; milestone approval by the funder's approver only, with a stated reason; external payments are records the recipient confirms or disputes, capped by the allocation; reward budgets checked under a row lock; every step audited | ✅ |
| T13 | Denial of service / cost abuse | D | Postgres-counted limits shared by all replicas: magic links per address and per IP, public search per IP, webhook deliveries per IP (checked before the body is read), assistant questions, reports, assignment requests; job timeouts and attempt caps; text length limits; AI kill switch and per-agent disable | 🟡 limits use fixed windows in Postgres, not a Redis sliding window (a burst can reach twice the limit across a window edge) |
| T14 | Repudiation of sensitive actions | R | `AuditEvent` append-only (UPDATE/DELETE revoked from the app role) with actor, action, target, reason and correlation id; IPs stored only as keyed hashes | ✅ |
| T15 | Secret exposure | I | Secrets only in deployment env / SSM; never in queue payloads, logs or prompts; session callback whitelists fields (tested); GitHub user tokens never stored | ✅ |
| T16 | Clickjacking and cross-origin leaks | T, I | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`; HSTS on HTTPS | ✅ |
| T17 | False claims of DPG recognition | S | "Officially recognized" only after an admin verifies a registry URL on the DPGA domain (audited); internal readiness is labelled as such; no client calls the DPGA (asserted by a test) | ✅ |

## Red-team cases in the test suite

- Strangers get 404 for jobs, projects, proposals, milestones and applications (T1).
- The session endpoint never contains `sessionToken` (T15).
- Cross-site POSTs are refused; signed callbacks pass (T3).
- `javascript:` and `data:` URLs are refused in URL fields (T4).
- Hostile text, issue/PR titles and file names can't break out of untrusted blocks in any agent prompt; secrets are
  redacted; the kill switch stops every agent before a model call; no agent has tools (T9, T10).
- A model reply that doesn't match the schema fails the step instead of being stored (T9).
- A forged webhook signature is rejected; a duplicate delivery is dropped (T6).
- A payment adapter or SDK fails the build; so does a DPGA network client (T12, T17).
- Concurrent reward commitments can't exceed the budget; agents can't overwrite confirmed answers (T12).

## Still to do by people (👤)

- External penetration test, or a structured internal test plus an OWASP ZAP scan of a staging deployment
  (`.github/workflows/zap.yml`, run by hand against a URL). Fix critical and high findings or record risk decisions.
- Set provider zero-retention / no-training options in each deployment and record them in the AI data policy.
