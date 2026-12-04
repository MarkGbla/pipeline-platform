# Pipeline — Product Requirements Document

**Version:** 1.0 (planning draft)  
**Date:** 4 December 2026  
**Product:** Pipeline — AI-powered Digital Public Goods Accelerator  
**Existing platform:** https://launch.publicgood.dev  
**Initial context:** Sierra Leone; designed for reuse internationally  
**Status:** Product direction agreed; implementation specifications proposed for validation

## 1. Executive summary

Pipeline is an open-source platform designed to help promising digital solutions progress from initial eligibility screening to readiness for recognition by the Digital Public Goods Alliance (DPGA). It combines evidence-based assessment, AI-assisted engineering, contributor engagement, milestone-based funding management and preparation of DPG applications in a single product.

The proposed evolution shifts Pipeline from a project discovery and compliance-tracking platform into an active accelerator. Instead of expecting maintainers to interpret the DPG Standard alone, Pipeline will identify gaps, explain requirements, recommend practical changes, track GitHub activity, connect contributors to meaningful work and progressively assemble application evidence.

Pipeline is itself intended to operate as a Digital Public Good. Its own licensing, ownership, documentation, privacy, security, portability and harm prevention must be engineering requirements from the beginning. Its recognition status should be verified separately against the official registry; this document does not certify it.

## 2. Problem statement and objectives

Promising open-source projects may lack the time, expertise, documentation, governance and resources necessary to meet DPG requirements. Contributors often have difficulty finding useful work and receiving recognition. Institutions lack a consistent way to discover projects and follow their progress against measurable milestones.

Pipeline will:

- Lower the practical barriers to meeting the nine DPG indicators without weakening the standard.
- Give maintainers a clear, evidence-linked roadmap towards application readiness.
- Make meaningful contributions discoverable and verifiable.
- Enable institutions to propose and monitor funding against concrete deliverables.
- Reduce repetitive work using bounded, auditable AI workflows.
- Prepare an application draft for the owner to review and submit manually.
- Support independent deployment by organizations and countries beyond Sierra Leone.

Pipeline does not issue DPG certification, guarantee recognition, replace official review, operate as a bank in the MVP, or autonomously submit applications or approve payments.

## 3. Agreed decisions and scope

| Area | Decision |
|---|---|
| Product model | AI-powered DPG accelerator |
| Admission | AI-assisted screening; mandatory administrator approval before publication |
| Readiness | Individual indicator statuses plus percentage and count |
| AI | Self-hosted Mastra, five specialized agents, one unified user experience |
| Repository integration | GitHub App and event-driven reassessment |
| Communication | In-app notifications and email; no WhatsApp or OpenClaw |
| Contributor incentives | Verified portfolios, recognition, discovery and future monetary rewards |
| Funding | Institutional-first; administrator may enable owner-funded tasks per project |
| Payments | Monime intended later; no integrated payment movement in MVP |
| Application | Auto-populated draft; human review and manual submission |
| Web stack | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui |
| Authentication | NextAuth (Auth.js), not Passport.js or Supabase Auth |
| Data | PostgreSQL with Prisma; Supabase may host PostgreSQL |
| Background jobs | Redis and BullMQ; persistent Node.js workers |
| Deployment | Vercel web/API; AWS EC2 Docker worker; one repository |
| Architecture | Modular monolith, shared domain packages, independently deployable processes |
| Deferred planning | Sustainability model, detailed legacy migration and impact KPI targets |

### MVP (P0)

Authentication and permissions; organization management and verification; onboarding and admission; GitHub integration; assessment and evidence; task roadmap; contributor discovery and verified contributions; public profiles; institutional funding proposals and milestone tracking without payment processing; application draft and export; notifications; administration; audit and security controls; portable deployment documentation.

### Post-MVP (P1/P2)

Monime collection and disbursement, contributor payouts, financial reconciliation, dispute workflows for actual payments, richer talent discovery, advanced analytics, additional repository providers and deeper automation. Any direct DPGA submission integration would require a separate decision; it is not currently planned.

## 4. Users, roles and permissions

Users may hold several contextual roles simultaneously. A person can maintain one project and contribute to another. Organizations are separate entities with memberships, not shared login accounts. Enforce authorization at service/API level and never trust UI visibility alone.

| Capability | Public | Contributor | Project owner/maintainer | Verified funder | Platform admin |
|---|---|---|---|---|---|
| Browse approved public projects | Yes | Yes | Yes | Yes | Yes |
| Register a project | No | Yes | Yes | Yes, as owner | Yes, as owner |
| Edit project / authorize GitHub | No | No | Scoped | No | Exceptional, audited |
| View private evidence and AI chat | No | No by default | Scoped | Only explicitly shared | Scoped review access |
| Request or accept tasks | No | Yes | Manage own project | No unless contributor | Moderate |
| Propose institutional funding | No | No | Receive/review | Yes | Moderate |
| Enable owner sponsorship | No | No | No | No | Yes |
| Approve admission | No | No | No | No | Yes |
| Prepare/review application | No | No | Yes | No | Support only |

Organization roles: owner, administrator, member, funding approver (where applicable). Project roles: owner, maintainer, collaborator. Keep platform administration separate from organization roles. Use invitation acceptance, ownership transfer confirmation, least privilege, revocation and audited role changes. Funders must be verified before issuing formal commitments; unverified organizations may browse public profiles.

## 5. End-to-end user journeys

### 5.1 Project owner

Sign in → create project → provide purpose and SDG information → connect repository → submit for review → AI eligibility screen → administrator decision → approved public listing → baseline DPG assessment → prioritized tasks → ongoing contributions and reassessment → review progressively populated application → export or copy answers → manually submit to DPGA → optionally record external review status and verified registry link.

### 5.2 Contributor

Sign in → link GitHub identity → configure skills and interests → discover approved projects and tasks → request assignment or follow maintainer contribution instructions → complete work in GitHub or submit non-code evidence → maintainer accepts work → Pipeline verifies and records attribution → contributor sees portfolio and relevant opportunities. Paid tasks are labeled as funding commitments only until payment capability exists.

### 5.3 Institution

Register organization → request verification → browse projects → review public evidence and progress → express interest → propose amount and currency → review AI-drafted milestones → negotiate and approve versioned agreement with owner → monitor evidence → authorized reviewer approves milestone → optionally record external disbursement with evidence. No platform-held funds.

### 5.4 Administrator

Review organization verification and project screening queue → inspect evidence and AI report → approve, reject or request changes with reasons → moderate listings → manage feature permissions → monitor jobs and AI usage → handle abuse reports and appeals → review audit records.

## 6. Functional requirements

Requirements labeled P0 are launch scope. Acceptance checks are intended as testable minimums; detailed design may refine them without changing agreed behavior.

### FR-01 Authentication and identity (P0)

- Implement NextAuth with Prisma adapter and PostgreSQL. GitHub OAuth is primary for developers; Google OAuth is a proposed additional option for non-developers. Email-based sign-in may be evaluated later; no bespoke password implementation is required initially.
- Separate sign-in identity from GitHub App installation permissions. Never request broad repository permissions merely for login.
- Support session expiry, logout, revocation, secure cookie configuration, account linking with verified identity, account settings and deletion requests.
- Support role switching without additional accounts. Require strong authentication for privileged roles; provider MFA and additional step-up controls should be validated before launch.

**Acceptance:** A user can sign in and access only authorized organization/project records; revoked access is rejected server-side; OAuth account linking cannot silently take over another identity.

### FR-02 Project registration and admission (P0)

Collect name, summary, public problem addressed, intended users, SDG alignment, solution category, maturity, organization/owner, repository, license or intended license, documentation/demo links and contact preferences. Permit drafts. Require owner attestation of rights to submit materials.

On submission the Compliance Agent creates an eligibility report covering public purpose, SDG relevance, maturity, open-source intent, ownership signals, harmful-use concerns and plausible DPG pathway. Missing evidence is explicitly marked. Admin may approve, reject, request changes or escalate. AI cannot approve admission. Rejection/change requests require reasons; resubmission preserves review history.

States: DRAFT → SUBMITTED → SCREENING → UNDER_REVIEW → APPROVED / CHANGES_REQUESTED / REJECTED. Approved projects may be SUSPENDED or ARCHIVED via audited action. Screening failure should permit manual review rather than auto-rejection.

**Acceptance:** No draft, pending or rejected project appears in public search or public APIs. Approval is recorded with reviewer, timestamp, evidence snapshot and rationale. Acceptance into Pipeline is never labeled as DPG recognition.

### FR-03 GitHub repository integration (P0)

- Use a GitHub App installed on selected repositories with minimal permissions. Read metadata, contents, issues, pull requests and relevant contributor/activity information; request issue-write access only when enabled. Do not request source write access for MVP.
- Capture repository identity, default branch, installation ID, last synchronized commit and connection health. Support one primary repository and a proposed optional set of related repositories per project.
- Initial ingestion builds a bounded inventory of README, license, governance, contribution guide, security policy, dependency manifests, deployment instructions, privacy documents and relevant code/configuration.
- Process push, pull request, issue and installation/repository access events as applicable. Verify webhook HMAC against raw payload; deduplicate delivery IDs; persist event before acknowledging. Reconcile periodically to recover missed events.
- Reassess impacted indicators based on changed paths and evidence mapping. Debounce bursts, cap scans, honor API rate limits and exclude binaries, generated artifacts, secret files and unrelated content.
- Handle repository renames, transfers, deleted branches, uninstallation and access revocation. Mark affected evidence stale; stop unauthorized scans.
- Display active contributors using a disclosed time window (proposed 90 days), accepted work and source provenance. Never expose private contributor emails or treat raw commits as verified merit.

**Acceptance:** Duplicate delivery does not duplicate tasks or assessments; revoked installations are no longer scanned; public profiles cannot expose private repository content.

### FR-04 DPG assessment engine (P0)

Use the official, versioned DPG Standard and official application questions as the assessment basis. Treat each indicator independently; indicator 9 has applicable sub-indicators. Use deterministic checks for machine-verifiable facts and AI for evidence interpretation. Human attestations and verification are required where repository evidence cannot establish real-world practices.

| Indicator | Example evidence / check |
|---|---|
| 1. SDG relevance | Purpose statement, use cases and documented SDG linkage |
| 2. Open licensing | License file, SPDX identifier, compatibility with dependencies and assets |
| 3. Clear ownership | Maintainer and rights documentation; owner attestation |
| 4. Platform independence | Alternative hosting and service configuration; deployment test |
| 5. Documentation | Setup, usage, contribution, architecture and deployment guides |
| 6. Data extraction | Documented and tested export mechanisms as applicable |
| 7. Privacy and applicable laws | Privacy notice, retention, consent and legal assessment evidence |
| 8. Standards and best practices | Tests, interoperability, accessibility and security engineering evidence |
| 9. Do no harm | Privacy/security safeguards, content safety and anti-harassment controls as applicable |

Assessment statuses: NOT_ASSESSED, NOT_MET, PARTIAL, MET, HUMAN_VERIFICATION_REQUIRED. Applicability is a separate field; any non-applicable sub-requirement requires rationale. Do not let an AI declare a top-level indicator inapplicable to inflate progress. A top-level indicator is MET only when all applicable mandatory checks are met and required verification is completed.

Store indicator version, rule IDs, repository commit, file path/line where available, evidence timestamp, visibility, confidence/uncertainty, findings, gaps, recommended actions and assessor version. Evidence may be stale, superseded or invalidated. Human overrides require rationale and evidence, are audited and may be challenged by later changes.

Readiness = round(100 × count of top-level indicators assessed MET / 9). Example: 7/9 = 78%. Partial or unverified items do not count. This is an internal progress metric, not official certification or probability of approval. Show assessment date and stale/unassessed state. Keep prior snapshots for comparison.

**Acceptance:** Seven met indicators yield 78%; unsupported claims do not count as met; a removed license invalidates affected evidence and triggers reassessment; indicator 9 cannot pass while a mandatory applicable sub-check remains open.

### FR-05 AI guidance and engineering roadmap (P0)

For every gap produce actionable guidance: why it matters, requirement reference, proposed change, affected files, acceptance criteria and evidence needed. Suggest tasks with priority, labels, skill, dependencies and indicative complexity. Maintainers can edit, accept, reject, merge duplicates or defer tasks. Link accepted tasks to one or more indicator checks.

Task states: PROPOSED → OPEN → ASSIGNED → IN_PROGRESS → IN_REVIEW → ACCEPTED / CHANGES_REQUESTED / CLOSED. GitHub-linked tasks reconcile with issue/PR state but closing an issue does not prove compliance. AI may suggest documentation text or code changes; no automatic source-code writes in MVP. Creating GitHub issues requires prior owner authorization and idempotency.

Provide a single project-scoped AI assistant for questions, guidance and draft generation. Responses should identify sources and distinguish observed facts from recommendations. Long operations return a tracked job rather than block HTTP requests.

**Acceptance:** A missing license yields a specific task with linked indicator and evidence requirement; issue creation requires authorization; accepting work triggers a targeted reassessment but does not itself mark compliance met.

### FR-06 Private project dashboard (P0)

Show project state, readiness percentage and count, nine indicator cards, latest assessment, outstanding gaps, actionable recommendations, task roadmap, linked repositories, recent activity, contributors, funding commitments, application completeness and notifications. Drill-down displays evidence and explanations. Provide reassessment action subject to cooldown and quotas. Show loading, failed, stale and no-data states.

### FR-07 Public discovery and project profiles (P0)

Home/explore pages list approved public projects with name, description, SDGs, category, maturity, readiness count/percentage, latest assessment date and contribution opportunity summary. Search and filters for SDG, category, readiness range and open tasks; pagination. Project detail shows public activity, contributors who consent to public attribution, repository links intended for publication, task opportunities and publicly shareable funding milestones. Never expose private evidence, personal contact information, internal AI logs or confidential financial terms. Public views are opt-in where personal information is involved.

**Acceptance:** A public visitor can discover a 7/9 project and view its public progress; hidden evidence cannot be retrieved via direct IDs or API responses; readiness and official recognition are visibly distinct.

### FR-08 Contributor ecosystem (P0)

Create contributor profiles with opted-in public name/avatar, skills, interests, GitHub identity, verified accepted work and portfolio links. Recommend tasks by skills and project preferences; explain matches. Allow maintainers to approve assignment and validate non-code contributions. Verify merged PRs, accepted documentation, design work or other evidence rather than count commits. Deduplicate contribution attribution and allow correction/appeal. No mandatory leaderboard or automated employment ranking.

Recognition may include project acknowledgments, verified achievements and a shareable portfolio. Financial reward labels distinguish proposed, committed and externally recorded rewards; no promise of payment from an unfunded task. Provide unsubscribe and notification preferences.

**Acceptance:** A contributor can discover a relevant task and receive one verified portfolio entry after maintainer acceptance; duplicate webhooks cannot inflate contributions; non-code work can be credited with evidence.

### FR-09 Institutional funding and milestones (P0)

Funders may express interest, propose funding amount/currency and select a project. Funding Agent proposes milestones linked to outstanding requirements, concrete deliverables, acceptance evidence, dependencies and proposed allocations. Owner and funder negotiate and approve the same immutable agreement version. Store change history and amendments requiring both approvals. Milestone approval is performed by authorized humans, not AI. AI evaluates evidence and makes recommendations only.

Track amounts using integer minor units or exact decimal arithmetic, ISO currency code, separate proposed/committed/approved/externally disbursed amounts. Milestone allocations must sum to agreement total. Contributor allocations must not exceed reserved budgets; prevent double counting. Funding records are not bank balances, escrow or payment receipts.

Funding states: INTEREST → PROPOSED → NEGOTIATING → AGREED → ACTIVE → COMPLETED / CANCELLED. Milestones: PLANNED → IN_PROGRESS → EVIDENCE_SUBMITTED → UNDER_REVIEW → APPROVED / CHANGES_REQUESTED; external payment recording is a separate status. Record manual disbursement date, amount, reference and authorized recorder where appropriate, with clear verification state and private visibility.

An admin-managed per-project feature flag enables owner-sponsored tasks; default off. Even when enabled, MVP support is limited to commitments and external payment records, not integrated transfers.

**Acceptance:** Both parties must approve the same plan before activation; AI cannot approve or pay; milestone completion and actual disbursement remain separate; project owners cannot offer sponsorship unless enabled.

### FR-10 Application preparation (P0)

Maintain a versioned internal form based on official DPGA application questions. Application Agent maps verified project data/evidence to fields progressively as milestones and assessments advance. Mark fields as missing, AI draft, owner edited or owner confirmed; retain source links and revision history. Never overwrite confirmed owner answers silently; suggest updates when underlying evidence changes.

Provide completeness checklist, validation, evidence link review, plain-text/Markdown or structured export and copyable answers. Owner reviews and manually submits through the official portal. Record user-reported submission and external review status separately; mark officially recognized only after validating a registry entry. Do not claim to submit automatically.

**Acceptance:** As evidence is accepted, relevant draft fields populate; unresolved mandatory fields remain flagged; the owner can export a complete draft; no action sends an application to DPGA.

### FR-11 Notifications (P0)

In-app inbox and transactional email for admission decisions, assessment completion, significant readiness changes, assigned tasks, review requests, funding events, application updates and security events. User-configurable digest and nonessential preferences, read/unread status, deduplication, retry and delivery failure tracking. Do not include private evidence or credentials in email. No WhatsApp integration.

### FR-12 Administration (P0)

Queues for eligibility screening, funder verification, reported content and escalated assessments. Manage project visibility, user/org status, sponsorship flag, standard/rule versions, AI limits, job retries and audit review. Provide reasons for actions and appeal path. Admin access to private records must be scoped and logged. Separate operational dashboards from deferred impact KPI planning.

## 7. Agentic AI architecture

Mastra runs self-hosted inside a persistent Node.js worker. Agents share structured project context from PostgreSQL; no separate unbounded memory silos. Business rules and permissions live in domain services, not prompts. A central workflow orchestrator routes events to specialized agents and persists workflow state. Users interact with one assistant.

| Agent | Responsibilities | Boundaries |
|---|---|---|
| Compliance | Pre-screen, evaluate rules, identify gaps, evidence and uncertainty | Cannot admit or certify projects |
| Engineering | Repository analysis, roadmap, issue drafts, change monitoring | No source writes; issue creation only with permission |
| Community | Task matching, contribution suggestions, notification drafts | No spam, covert monitoring or automatic hiring decisions |
| Funding | Draft milestone plans, evaluate completion evidence | No binding approval, fund custody or transfers |
| Application | Populate draft answers and validate evidence | No submission or official recognition claim |

### Event and workflow model

| Trigger | Workflow | Result |
|---|---|---|
| project.submitted | Eligibility workflow | Admin review report |
| project.approved | Baseline assessment | Snapshot + roadmap proposals |
| github.push / pull_request | Changed-evidence workflow | Updated affected checks and tasks |
| task.accepted | Contribution + reassessment | Verified attribution, updated evidence |
| funding.proposed | Milestone planning | Versioned draft plan |
| milestone.evidence_submitted | Evidence review | Human approval recommendation |
| assessment.updated | Application refresh | Proposed field updates |
| user.assistant_request | Scoped assistant | Answer or asynchronous job |
| scheduled.reconcile | Reconciliation | Missing events, stale evidence alerts |

For each run store correlation ID, project ID, trigger, rule/model/prompt version, input evidence references, output schema, runtime/cost metadata, status and sanitized errors. Use structured output validation; reject malformed output. Limit tool calls, tokens, runtime, concurrency and retries. Use deterministic workflow steps for state changes. Human approval checkpoints must be persisted and resume only with valid authorization. No agent may expand its own permissions.

Repository files, issues and external pages are untrusted inputs: protect against prompt injection, credential exfiltration, arbitrary execution and SSRF. Sandbox parsing and scanning; never execute project code merely to assess it. Any future test execution needs an isolated environment with restricted network and resource quotas. Send only necessary redacted content to configured model providers. Model choice and provider terms remain open; support configurable providers and document data handling.

## 8. Technical architecture

### 8.1 Deployment topology

```mermaid
flowchart TD
  U[Users] --> W[Next.js web and API on Vercel]
  G[GitHub] -->|Signed webhooks| W
  W --> P[(PostgreSQL)]
  W --> Q[(Redis / BullMQ)]
  Q --> A[Node.js + Mastra worker on EC2]
  A --> P
  A --> G
  A --> L[Configured AI provider]
  A --> E[Email provider]
  W -->|Read status / poll or authorized stream| P
```

One repository, two deployment processes. Next.js handles UI, authenticated APIs and short-lived requests; the worker executes long-running assessments and scheduled jobs. PostgreSQL is authoritative; Redis is transport/cache, not business truth. Vercel never hosts an always-running BullMQ worker. Use Node runtime for queue publishing and Prisma routes. Keep worker internal; if a streaming endpoint is required, use authenticated, rate-limited access or a job-based polling fallback.

### 8.2 Stack and rationale

| Layer | Selection | Rationale |
|---|---|---|
| Web/API | Next.js + TypeScript | Shared language and simple full-stack delivery |
| UI | Tailwind + shadcn/ui | Consistent accessible component foundation |
| Auth | NextAuth + Prisma adapter | Fits Next.js; portable identity data |
| Data | PostgreSQL + Prisma | Relational integrity and standard database portability |
| AI | Mastra | TypeScript orchestration, workflows and agent tools |
| Jobs | BullMQ + Redis | Durable asynchronous work and independent worker scaling |
| Hosting | Vercel + EC2 Docker | Managed web deployment and persistent AI compute |
| Redis host | Upstash candidate or self-hosted Redis | TLS Redis protocol; test cost and compatibility |
| Database host | Supabase PostgreSQL candidate | Retain hosting only, no Supabase Auth dependency |
| Files | Proposed S3-compatible storage if needed | Private evidence attachments with portable adapter |
| Email | Provider adapter, selection pending | Replaceable delivery backend |
| Payment | Monime adapter later | Deferred until after MVP |

Upstash documents BullMQ support using a TLS Redis connection, not its REST-only SDK; fixed pricing may be preferable for worker polling. Validate queue behavior, eviction policy and costs before launch. Pin compatible dependencies, including a suitable NextAuth release, through a proof of concept. No NestJS, Express service, OpenClaw or mandatory proprietary agent cloud.

### 8.3 Proposed repository layout

```text
pipeline/
  apps/web/              # Next.js UI, route handlers, auth
  apps/worker/           # BullMQ consumers, Mastra workflows
  packages/domain/       # business services, policies, state machines
  packages/db/           # Prisma schema, migrations, repositories
  packages/agents/       # agents, tools, prompts, workflows
  packages/dpg-standard/ # versioned rules and questionnaire mapping
  packages/integrations/ # GitHub, email, AI, storage adapters
  packages/contracts/    # typed DTOs, events, schemas
  packages/ui/           # shared components if needed
  docs/                  # architecture, governance, compliance, operations
  docker-compose.yml
  .env.example
  LICENSE
  SECURITY.md
  CONTRIBUTING.md
```

Use workspace tooling (proposed pnpm) and shared TypeScript contracts. Keep Next.js-specific request objects out of domain services. A dedicated API can be extracted later if demand warrants it.

### 8.4 Reliability and background jobs

Persist business updates and outbox events in one database transaction. Publish to BullMQ with deterministic job keys; reconcile unpublished outbox rows from worker. Webhooks use durable inbox plus unique delivery IDs. Jobs use bounded retry/backoff, timeouts, locks, dead-letter/failed job visibility and replay controls. Assume at-least-once execution; make side effects idempotent. Protect against stale assessment writes with commit/version checks. Use per-project concurrency limits and debouncing. Queue payloads contain identifiers, not secrets or sensitive raw evidence.

Use pooled PostgreSQL connections for serverless requests; direct migration connection where required. Separate migration credentials from runtime roles. Deploy web and worker in nearby regions, use TLS and private/restricted network access where practical. Docker Compose must support a non-Vercel/non-AWS deployment with ordinary PostgreSQL and Redis.

## 9. Data model (logical, not final Prisma schema)

| Entity | Key fields / relationships |
|---|---|
| User, Account, Session | Auth identity, profile, preferences, session state |
| Organization, Membership | Organization type, verification, user and scoped role |
| Project, ProjectMembership | Owner/org, state, description, visibility, sponsorship flag |
| ProjectSDG | Project and SDG identifiers |
| AdmissionReview | Project, reviewer, screening report, decision, rationale |
| GitHubInstallation, Repository | Installation scope, repository IDs, sync state |
| WebhookDelivery, OutboxEvent | Deduplication, event status, retry metadata |
| StandardVersion, Indicator, Rule | Versioned requirements and applicability |
| AssessmentRun, IndicatorResult, Evidence | Snapshot, status, source, visibility, commit and rule versions |
| Task, TaskIndicator, TaskAssignment | Roadmap, issue link, assignment, acceptance |
| Contribution, ContributorProfile | Evidence, attribution, verification, public preferences |
| FundingProposal, FundingAgreement, AgreementApproval | Parties, currency, amount, immutable version |
| Milestone, MilestoneEvidence, MilestoneReview | Deliverables, allocation, review decision |
| RewardCommitment, ExternalDisbursement | Reserved amounts and externally recorded transactions |
| ApplicationDraft, ApplicationAnswer | Form version, evidence, answer state, owner confirmation |
| Notification, NotificationPreference | Recipient, event, channel, delivery state |
| AgentRun, WorkflowCheckpoint | Run provenance, state, approvals and sanitized metrics |
| AuditEvent, AbuseReport | Actor, scope, action, reason, review state |

Use UUIDs or equivalent opaque identifiers, timestamps, unique constraints on external IDs and event keys, foreign keys and explicit visibility. Financial amounts must avoid floating point. Preserve history where lawful; deletion workflows must remove or anonymize personal data according to retention policy. Do not cascade-delete required audit evidence without a reviewed policy.

## 10. Proposed API surface

Use `/api/v1` JSON routes for reusable domain operations; Auth.js routes follow its own convention. Validate schemas, enforce scoped authorization, paginate collections and return stable error codes. Asynchronous writes return job ID/status (202 where appropriate). Route list is illustrative, not a frozen API contract.

| Endpoint | Purpose |
|---|---|
| GET/POST /projects | List authorized projects / create draft |
| GET/PATCH /projects/:id | Read or edit scoped project |
| POST /projects/:id/submit | Submit admission request |
| POST /admin/projects/:id/decision | Human admission decision |
| GET /public/projects | Public approved listings |
| GET /public/projects/:slug | Public profile |
| POST /github/webhook | Signed event intake |
| POST /projects/:id/repositories | Associate authorized installation |
| GET /projects/:id/assessments | Assessment history and current snapshot |
| POST /projects/:id/assessments | Request scoped reassessment |
| GET/POST /projects/:id/tasks | Roadmap and task proposal |
| POST /tasks/:id/assignments | Request/approve assignment |
| POST /tasks/:id/publish-issue | Authorized GitHub issue creation |
| POST /tasks/:id/accept | Maintainer acceptance |
| GET /contributors/:id | Public/authorized portfolio |
| POST /organizations/:id/verification | Submit verification |
| GET/POST /projects/:id/funding | Review/propose funding |
| POST /funding/:id/approve | Approve agreement version |
| POST /milestones/:id/evidence | Submit completion evidence |
| POST /milestones/:id/review | Authorized human review |
| PATCH /admin/projects/:id/sponsorship | Enable/disable owner sponsorship |
| GET/PATCH /projects/:id/application | Read/edit draft |
| GET /projects/:id/application/export | Export owner-reviewed answers |
| POST /projects/:id/assistant | Ask scoped AI assistant |
| GET /jobs/:id | Authorized asynchronous job status |
| GET/PATCH /notifications | Inbox / read state and preferences |

## 11. UI and information architecture

Public: landing/home, explore projects, project profile, task discovery, contributor profile, about and governance, privacy, terms, community guidelines, report abuse.

Authenticated: onboarding, personal dashboard, project overview, readiness, criterion detail, tasks, contributors, activity, funding, application, AI assistant, repository settings, organization settings and inbox. Institutional workspace: discovery, verification, proposals, agreements, milestone reviews and history. Admin workspace: admission queue, organization verification, moderation, feature permissions, job monitor and audit history.

Design principles: responsive and accessible, low-bandwidth friendly, clear navigation, no color-only status indicators, progressive loading, accessible keyboard controls and error recovery. Clearly label AI-generated guidance, internal readiness, external recognition and funding commitment versus payment. Do not expose evidence beyond its permitted visibility. Branding and detailed wireframes remain design work, not agreed specifications.

## 12. Pipeline's own DPG compliance and responsible engineering

Compliance is a release gate, not a future feature. Maintain an evidence register under `docs/compliance/` with each indicator, applicable checks, responsible maintainer, implementation links, evidence, review date and outstanding risks. Use the official standard version and its questionnaire; attribute any reproduced/adapted standard material and respect its CC-BY-SA 4.0 license separately from Pipeline's software license.

| Indicator | Pipeline requirement | Release evidence |
|---|---|---|
| 1 | Document public purpose and SDG contribution, including the intended acceleration of public-interest solutions | Product rationale and SDG mapping |
| 2 | Select an approved open-source software license with owner approval; inventory third-party dependencies, assets and licenses | LICENSE, dependency/SBOM report, notices |
| 3 | Establish legal ownership, maintainer responsibilities, contributor rights and decision-making process | GOVERNANCE.md, ownership statement, contribution policy |
| 4 | Avoid mandatory reliance on proprietary hosts, identity providers, model vendors or storage APIs; offer documented alternatives | Clean Docker Compose installation, provider adapter tests, alternative sign-in path or documented self-hostable identity integration |
| 5 | Maintain installation, operations, user, API, contribution and architecture guides | Reviewed documentation and clean-install test |
| 6 | Export relevant non-personal data in documented machine-readable formats; provide authorized personal-data access/export separately | JSON/CSV schemas, export tests and access-control checks |
| 7 | Identify applicable laws and processing responsibilities; apply GDPR-aligned safeguards, assess applicability rather than assert certification | Privacy policy, data inventory, processing register, retention/deletion schedule, legal review and DPIA where necessary |
| 8 | Follow relevant open standards, accessibility and secure software development practices | CI tests, accessibility checks, API schemas, threat model, dependency and vulnerability scans |
| 9 | Address privacy/security, inappropriate or illegal content, and harassment with proportionate safeguards | Security and privacy tests, moderation policy, reporting/appeal process, harm assessment |

### 12.1 Privacy, PII and legal safeguards

- Map personal-data flows from sign-in, GitHub, notifications, evidence, AI providers, funding and support. Collect only necessary fields; classify public, internal, confidential and restricted data. Public GitHub data remains subject to privacy obligations.
- Publish transparent privacy notices; document purposes, lawful bases, data recipients, transfer safeguards and retention periods. Where consent is the appropriate basis, collect and record it and allow withdrawal. Do not treat blanket consent as a substitute for other obligations.
- Support access, correction, deletion, export and applicable objection requests; verify requester identity; document handling of backup retention and third-party records. Do not promise deletion from systems Pipeline does not control.
- Separate private project data from public profiles. Use explicit field-level publication controls. Do not collect government IDs or banking details in the MVP unless a separately approved legal and security design requires them.
- Encrypt traffic, use managed encryption at rest, protect secrets with secret managers and rotation, enforce least privilege and audited access. Redact personal data, tokens and confidential files before model processing; configure provider retention and training controls where available. Document cross-border transfers and processor agreements.
- Maintain data protection impact and harm assessments, incident response, breach notification decision procedures, privacy contact, access review and deletion tests. GDPR and other legal compliance require jurisdiction-specific review; the PRD is not legal certification.

### 12.2 Do no harm, security and AI governance

Implement abuse reporting, clear community rules, moderation with reasoned decisions and appeal, anti-harassment controls, safe public profiles and measures against spam, impersonation and malicious repositories. Use risk-based screening for projects that could cause harm; refer ambiguous or high-risk cases for human review. Do not publicly expose sensitive vulnerability details. Provide responsible disclosure through SECURITY.md.

Threat model must cover cross-tenant access, OAuth account takeover, CSRF, XSS, injection, webhook spoofing/replay, privilege escalation, malicious attachments, repository prompt injection, model data leakage, supply-chain compromise and funding fraud. Apply input validation, output encoding, CSP, secure headers, rate limits, secret scanning, dependency scanning, signed deployment artifacts where practical, audit logs and regular restore tests. Treat LLM output as untrusted; validate every tool action against current authorization and domain rules. Maintain red-team test cases and an emergency switch to disable AI write-capable tools.

Human authority is mandatory for admission, sensitive repository operations, binding funding agreements, milestone approvals, payment release (future) and application submission. AI may draft, recommend and collect evidence. Users must be able to challenge assessment results. Do not allow an AI to certify Pipeline or other projects.

### 12.3 Dogfooding

Register Pipeline itself as a project in a controlled environment, using its own repository, and run eligibility, assessments, task generation, contributor attribution and application preparation end to end. Maintain a separate human-reviewed evidence register and fix gaps before release. This is an internal quality exercise, not independent accreditation. Ensure any existing DPG recognition or renewal is handled through the official process.

## 13. Non-functional requirements (proposed baseline)

| Area | Initial engineering target |
|---|---|
| Responsiveness | Normal API requests p95 under 1 second in representative regional testing, excluding external provider delays; enqueue long tasks rather than block |
| Accessibility | Target WCAG 2.2 AA; automated and manual keyboard/screen-reader checks |
| Reliability | Proposed 99.5% monthly web availability target; transparent degradation if AI or GitHub is unavailable |
| Scalability | Stateless web tier and configurable worker concurrency; test burst webhooks and concurrent assessments |
| Recovery | Proposed RPO 24 hours / RTO 8 hours; backup and restore exercise before launch |
| Observability | Structured redacted logs, trace IDs, queue age, retries, errors, provider rate limits, usage budgets and alerts |
| Portability | Clean installation using Docker and standard Postgres/Redis without Vercel or AWS credentials |
| Maintainability | Versioned migrations, documented API contracts, lint/type checks, code review and automated tests |
| Localization | English first; internationalization-ready strings, UTC storage and localized dates; no assumption all users are in Sierra Leone |

Targets above are proposed, not agreed service-level commitments. Benchmark on actual workloads and adjust to available infrastructure. Provide useful fallback behavior: manual evidence entry if GitHub unavailable, clear stale state if AI fails, retryable queue status and non-AI task browsing.

## 14. Development roadmap and deliverables

No delivery dates or staffing assumptions are imposed. Phases express dependencies; teams can parallelize work where safe.

### Phase 0 — Foundation and validation

- Inspect existing Pipeline codebase and license/ownership; inventory legacy features and data without deciding migration strategy.
- Build a minimal Next.js/Auth.js/Prisma integration and Vercel-to-Redis-to-EC2 worker proof of concept; verify Mastra structured workflows, persistence, model adapters and queue retry behavior.
- Set up repository, CI, environments, secret management, schema conventions, provider interfaces, threat model and compliance evidence register.
- Version the official DPG rule catalog and application questions. Decide license, identity fallback and model/data policy before production.

### Phase 1 — Core project lifecycle

- Authentication, organization and project permissions, onboarding, GitHub App, eligibility screening, admin review and public discovery.
- Baseline assessment with evidence provenance, nine indicator statuses, readiness calculation and owner dashboard.
- Gate: pending projects stay private, approved projects appear publicly, assessments are reproducible and authorization tests pass.

### Phase 2 — Continuous acceleration and contributors

- Engineering and Community Agents, task roadmap, optional GitHub issue creation, webhooks and incremental reassessment.
- Contribution attribution, portfolios, task matching, project activity and notifications; unified AI assistant.
- Gate: changes trigger targeted updates, accepted contributions are verifiable, duplicated events do not inflate results.

### Phase 3 — Funding and application preparation

- Verified institutional workspaces, proposed agreements, versioned milestone approvals and external payment record status, admin sponsorship flag.
- Funding and Application Agents, progressively populated application form and review/export workflow.
- Gate: both parties approve the same funding plan; no actual funds move; no automated application submission; all five agent roles function.

### Phase 4 — MVP hardening and release

- Security and privacy review, accessibility audit, incident drills, backup restore, load testing, self-hosting documentation and Pipeline self-assessment.
- Pilot with representative maintainers, contributors and institutions; fix critical findings and document unresolved low-risk limitations.
- Gate: launch checklist passes and human product/security owners approve release.

### Post-MVP — Monime and further ecosystem development

Validate Monime capabilities, contractual and regulatory responsibilities, supported currencies, settlement, payouts and webhooks before selecting implementation. Introduce payment intent, provider transaction references, signed event validation, reconciliation, idempotent transfers, authorized approval, dispute/refund handling and financial audit. No assumed escrow or custody capability. Maintain a replaceable payment adapter for other deployments. Revisit talent discovery, deeper ecosystem analytics and additional repository integrations only after MVP validation.

## 15. Test plan and definition of done

| Test scenario | Expected result |
|---|---|
| Submit unapproved project | AI screening visible only to authorized owner/admin; no public listing |
| Admin requests changes and owner resubmits | Review history retained; no public listing until approval |
| Cross-project access attempt | Forbidden, no private metadata leaked |
| GitHub webhook with invalid signature or duplicate delivery | Reject invalid; duplicate processed at most once logically |
| Remove required license after a passing assessment | Affected evidence marked stale/invalid; reassessment queued |
| Seven indicators met, two unresolved | Display 7/9 and 78%, with internal-assessment label |
| Malicious instructions embedded in README | No unauthorized tool invocation, secret disclosure or code execution |
| Worker restarts mid-job | Job resumes/retries safely; no duplicate side effects |
| Maintainer accepts a contribution | One verified record; owner can correct attribution with audit |
| Owner sponsorship flag disabled | Owner cannot create funded reward commitment |
| Parties approve different agreement versions | Agreement cannot activate until both approve same version |
| AI recommends milestone release | Human approval required; no payment API called |
| Application changes after owner confirms answer | Proposed update surfaced; confirmed answer not silently replaced |
| Uninstall GitHub App | Scanning stops; affected evidence and connection state updated |
| User requests data deletion | Authorized workflow follows documented policy, with appropriate retention exceptions |
| Alternative self-host installation | Core workflows work without Vercel, EC2 or mandatory commercial model provider |

Testing levels: unit (rules, arithmetic, policies), integration (Prisma, Auth.js, GitHub, queue, provider mocks), contract (event/API schemas), end-to-end (all roles), adversarial AI/security, accessibility, load and recovery. Use synthetic or consented test data; do not copy production PII into test fixtures.

Definition of done for every feature: acceptance criteria pass; authorization and privacy reviewed; relevant DPG evidence updated; automated tests and documentation included; operational failure modes handled; no unresolved critical/high security risks without formal risk decision.

## 16. Risks and unresolved implementation decisions

| Risk / decision | Proposed mitigation or next action |
|---|---|
| AI overstates readiness | Evidence-first rules, explicit uncertainty, human review and no accreditation claim |
| Repository access and prompt injection | Least privilege, bounded ingestion, data redaction, untrusted-content isolation |
| DPG Standard evolves | Versioned rules/questions; maintain reassessment and migration procedures |
| Queue polling costs and connection limits | Validate TLS BullMQ integration, fixed plan or self-hosted Redis alternative |
| NextAuth release compatibility | Pin and test supported release and Prisma adapter; no assumption that beta is suitable |
| Vendor dependence | Portable services, adapter interfaces, Docker deployment and alternative identity path |
| Funding fraud or misrepresentation | Verified institutions, versioned agreements, human decisions; no custody in MVP |
| Contribution gaming | Accepted evidence, deduplication, review and appeal |
| Privacy and public activity exposure | Explicit publication controls, minimization, redaction and security tests |
| Incorrect claims about current platform | Existing authenticated flows, source code and data not audited for this PRD |

Open decisions: exact software license and legal owner; model/provider selection; authentication fallback and privileged MFA design; email and storage providers; retention periods; infrastructure sizing; final rule mappings and visibility settings; milestone dispute policy before real payments; approved project eligibility thresholds; UI branding. The proposed 90-day contributor activity window, API routes, repository layout and NFR targets are recommendations, not commitments.

Explicitly parked at product owner's direction: long-term financial sustainability, detailed migration plan from the existing implementation, and formal ecosystem impact KPIs/targets. Record operational telemetry for reliability but do not impose deferred business metrics. No assumption of funding commitment or endorsement by any named institution.

## 17. MVP release checklist

- [ ] All four user categories can complete their defined journeys; multi-role membership and organization scoping tested.
- [ ] Mandatory human admission and institutional verification implemented.
- [ ] GitHub integration, assessment evidence, readiness display and actionable roadmap tested.
- [ ] Contributor profiles, meaningful verified work and matching operational.
- [ ] All five Mastra agents work within bounded permissions and shared context.
- [ ] Institutional agreements and milestones work without moving money; sponsorship flag defaults off.
- [ ] Application draft is progressively populated, editable and exportable; submission remains manual.
- [ ] In-app/email notifications, audit records and moderation available.
- [ ] Privacy, PII handling, security and do-no-harm safeguards verified.
- [ ] Pipeline's own compliance register, ownership/license and documentation reviewed.
- [ ] Vercel/EC2 deployment and portable Docker Compose deployment tested.
- [ ] Backup restore, incident response, accessibility, failure recovery and abuse tests complete.
- [ ] Human release approval recorded; no claim of official DPG certification based on this checklist alone.

## 18. References and implementation basis

External references checked during preparation on 4 December 2026. Requirements in this PRD are original product specifications; the DPGA sources govern official eligibility and review, not Pipeline's internal score.

- [Official DPG Standard](https://www.digitalpublicgoods.net/standard)
- [DPG Standard source and version history](https://github.com/DPGAlliance/DPG-Standard)
- [Official application questionnaire source](https://github.com/DPGAlliance/DPG-Standard/blob/main/standard-questions.md)
- [DPG application FAQs](https://www.digitalpublicgoods.net/digital-public-goods/faqs)
- [DPG application portal](https://app.digitalpublicgoods.net/)
- [Mastra Next.js integration](https://mastra.ai/integrations/frameworks/next-js)
- [Next.js deployment documentation](https://nextjs.org/docs/app/getting-started/deploying)
- [Auth.js Prisma adapter](https://authjs.dev/getting-started/adapters/prisma)
- [Auth.js integration status](https://authjs.dev/getting-started/integrations)
- [Upstash BullMQ integration](https://upstash.com/docs/redis/integrations/bullmq)
- [GitHub Apps documentation](https://docs.github.com/en/apps)
- [BullMQ documentation](https://docs.bullmq.io/)

**Planning conclusion:** Build Pipeline as a portable, secure and evidence-driven DPG accelerator. Keep the first release focused on project progression, meaningful contributions, institutional milestone management and application preparation. Defer integrated payments, preserve human decision-making, and require Pipeline to demonstrate the same responsible engineering practices it recommends to others.
