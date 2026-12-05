# MVP release checklist and approvals (P4.8)

The PRD §17 checklist, with where the evidence lives. Engineering filled in the evidence; **people tick the boxes**
after checking it. Passing this checklist is not DPG certification.

| # | PRD §17 item | Evidence | Remaining human work | ✔ |
| --- | --- | --- | --- | --- |
| 1 | All four user categories complete their journeys; multi-role membership and org scoping tested | domain tests per service and capability matrix; `apps/web/e2e/` (owner, funder, admin, public) | pilot runs each PRD §5 journey with real people | ☐ |
| 2 | Human admission and institutional verification | admission and org-verification services + tests; admin queues | — | ☐ |
| 3 | GitHub integration, assessment evidence, readiness, roadmap | `packages/integrations/test/github.contract.test.ts`, assessment and task tests | dogfooding steps 3–5 | ☐ |
| 4 | Contributor profiles, verified work, matching | contributor/contribution tests | pilot contributors | ☐ |
| 5 | Five Mastra agents within bounded permissions and shared context | `packages/agents/test/` red-team suite: no tools, kill switch, untrusted blocks, every agent on the allowlist, all five PRD agent types present | live-provider check in staging | ☐ |
| 6 | Agreements and milestones without moving money; sponsorship off by default | funding/milestone/reward tests; `no-payments.test.ts` | pilot funder | ☐ |
| 7 | Application draft populated, editable, exportable; submission manual | application tests; `no-dpga.test.ts` | dogfooding step 6 | ☐ |
| 8 | Notifications, audit, moderation | notification, audit and moderation tests; admin pages | — | ☐ |
| 9 | Privacy, PII, security, do-no-harm | `docs/architecture/threat-model.md`, `docs/compliance/privacy/`, privacy and red-team tests, ZAP workflow | pen test or structured test + ZAP on staging; legal review of retention; provider zero-retention set | ☐ |
| 10 | Own compliance register, ownership/licence, docs reviewed | `docs/compliance/`, `GOVERNANCE.md` | licence decision; indicator sign-off (`docs/compliance/dogfooding.md`) | ☐ |
| 11 | Vercel/EC2 and Compose deployments tested | `docs/operations/deployment.md`; `.github/workflows/selfhost.yml` runs the core journeys on Compose with no cloud credentials | staging deploy on Vercel + EC2 | ☐ |
| 12 | Backup restore, incident response, accessibility, failure recovery, abuse tests | `docs/operations/runbooks.md`, incident procedure, `a11y.spec.ts`, rate-limit tests, `load/` | restore drill; load tests on staging; screen-reader passes (NVDA, VoiceOver) | ☐ |
| 13 | Human release approval recorded; no claim of DPG certification | this file; "internal readiness" labels (tested) | approvals below | ☐ |

## Pilot (👤)

Synthetic or consented data only. Participants: at least two maintainers, two contributors, one funder institution,
one admin. Record findings with severity; fix every critical issue; list accepted low-risk limitations here.

| Finding | Severity | Decision |
| --- | --- | --- |
| | | |

## Known limitations (engineering)

- No file uploads: evidence is links (by design for the MVP).
- Rate limits use fixed windows in Postgres, not a Redis sliding window.
- Daily and 6-hourly jobs run as in-process timers; move to BullMQ schedulers before running several worker replicas.
- Datasets offer JSON and CSV, not the legacy XML format.
- `style-src` still allows inline styles.

## Approvals

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Product owner | | ☐ approve ☐ reject | |
| Security owner | | ☐ approve ☐ reject | |
