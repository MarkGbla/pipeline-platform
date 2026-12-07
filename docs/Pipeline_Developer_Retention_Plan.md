# Pipeline — Developer Retention & Contributor Engagement Strategy

**Status:** Proposed product strategy  
**Scope:** Developer retention, open-source participation and sustained project progress  
**Audience:** Pipeline product, engineering, community and programme teams

## 1. Purpose

Pipeline is an AI-powered Digital Public Goods (DPG) accelerator. Its success depends not only on attracting projects but also on keeping project owners and contributors actively involved until projects achieve DPG readiness and beyond.

The retention strategy should make Pipeline useful even when no financial incentives are available. Developers should return because they can find meaningful work, receive useful guidance, demonstrate their abilities, build professional relationships and see the impact of their contributions.

The objective is not to maximize time spent on the platform. It is to maximize meaningful, sustained participation in open-source projects.

## 2. Retention objectives

- Increase the proportion of approved projects that make continuous progress towards the nine DPG criteria.
- Help new contributors find and complete their first meaningful contribution quickly.
- Increase repeat contributions across projects and over time.
- Reduce abandoned projects, stale issues and unanswered contributor requests.
- Help developers establish a credible, evidence-based professional reputation.
- Make open-source participation valuable with or without funding.
- Maintain engagement after projects complete their DPG application or achieve official recognition.

## 3. Developer segments and reasons to return

| Segment | Primary motivation | Reason to return |
|---|---|---|
| New contributors and students | Learning and practical experience | Beginner-friendly issues, guidance and feedback |
| Experienced engineers | Meaningful technical work and professional reputation | Relevant challenges, maintainer relationships and verified contributions |
| Project owners and maintainers | Building sustainable products and achieving DPG readiness | AI guidance, project progress, contributor support and funding visibility |
| Technical writers, designers and security specialists | Applying specialized skills | Relevant non-code tasks and recognition for accepted work |
| Contributors with funding opportunities | Fair compensation | Clearly scoped sponsored tasks and transparent reward status |
| Alumni and recognized DPG maintainers | Long-term impact and leadership | Mentoring, maintenance tasks and new collaboration opportunities |

A single account can act as both project owner and contributor. Recommendations should adapt to the user's current interests and activity rather than locking users into one persona.

## 4. Core retention loop

```mermaid
flowchart LR
 A[Discover relevant work] --> B[Choose or claim a task]
 B --> C[Receive guidance and contribute]
 C --> D[Maintainer reviews contribution]
 D --> E[Accepted work and verified recognition]
 E --> F[See project progress and impact]
 F --> G[Receive relevant next opportunity]
 G --> A
```

The loop only works when projects have useful tasks, contributors receive timely feedback and accepted contributions are recognized. Notifications alone cannot compensate for poor task quality or unresponsive maintainers.

### Project owner loop

1. View DPG readiness and outstanding criteria.
2. Receive AI-generated recommendations and prioritize tasks.
3. Assign work to team members or open tasks to external contributors.
4. Review submitted contributions and merge or accept work.
5. See updated evidence, readiness and application progress.
6. Receive a clear next action and repeat until the project is ready.

### Contributor loop

1. Discover opportunities matching skills, interests and availability.
2. Understand the task, acceptance criteria and expected effort.
3. Express interest or claim the task under project rules.
4. Contribute through GitHub or another approved evidence channel.
5. Receive feedback and verified credit after acceptance.
6. See the contribution's impact and discover another relevant opportunity.

## 5. First-session activation

### Contributor onboarding

Ask for only the information needed to make useful recommendations:

- GitHub account connection or identity link where available.
- Skills, interests and preferred contribution types.
- Experience level and optional availability.
- Optional preferred SDG areas.

Immediately present a small set of relevant, actionable tasks. Each recommendation should explain why it matches. Allow users to skip profile fields, browse freely and edit preferences later.

A contributor is considered activated when they submit their first substantive contribution for review, not merely when they register. First accepted contribution is a separate success milestone.

### Project owner onboarding

After mandatory administrator approval, show the initial DPG assessment, the criteria met out of nine, the internal readiness percentage and the next three recommended actions. Help the owner publish at least one well-defined contribution opportunity where appropriate.

A project owner is considered activated when they complete a meaningful readiness action or publish an actionable task after receiving the baseline assessment.

## 6. Retention mechanisms

### 6.1 Personalized opportunity feed — MVP

Provide a dedicated contribution discovery page with filters for skill, difficulty, SDG, project, contribution type, estimated effort and sponsored status.

Each task should show:

- Clear title, context and expected deliverable.
- Acceptance criteria and relevant repository or issue link.
- Skill level and estimated effort (clearly marked as an estimate).
- Maintainer or project contact, task status and availability.
- Related DPG criterion, where applicable.
- Funding or reward status, if applicable.

The Community Agent recommends opportunities using explicit user preferences, recent accepted work and task availability. Begin with straightforward rules and ranking; use AI to enrich explanations and matching where useful. Avoid making every feed request an LLM call.

Allow developers to dismiss, save or report opportunities and adjust preferences. Do not recommend closed, unavailable or stale tasks.

### 6.2 AI-assisted contribution journey — MVP

The Community Agent helps contributors identify suitable work. The Engineering Agent helps explain issue context, repository structure, contribution guidelines and acceptance criteria using authorized repository evidence.

The assistant should help a developer understand what to do, not manufacture contribution credit or submit work without authorization. It must distinguish verified repository facts from suggestions and must not expose private repository content to unauthorized users.

### 6.3 Verified contributor profile — MVP

Provide a professional profile that developers can share voluntarily. Include accepted contributions, relevant projects, verified GitHub links, contribution types and skills demonstrated through work. Where evidence supports it, indicate which DPG criterion or milestone the contribution helped advance.

Verification should rely on accepted pull requests, maintainer-confirmed deliverables or other auditable evidence. Do not award reputation simply for commits, comments, lines of code or AI-generated activity. Credit non-code work, co-authors and team contributions fairly. Allow corrections and disputes.

Public profile visibility and external sharing must respect user privacy preferences. Avoid disclosing private activity or personal information without permission.

### 6.4 Progress and recognition — MVP / later

Show meaningful progress in both private dashboards and approved public project profiles:

- Criteria assessed as met out of nine and internal readiness percentage.
- Recently accepted contributions and closed tasks.
- Milestones achieved and next recommended actions.
- Contributor acknowledgements and project activity.

The score is an internal Pipeline assessment, not official DPG recognition. For public readiness, use criteria assessed as met divided by nine; distinguish partial progress and human verification in detailed views. Do not inflate scores for activity alone.

Later, introduce opt-in shareable milestone cards, verified contribution summaries, and recognition for first accepted contributions, sustained maintenance and mentoring. Avoid competitive global leaderboards or arbitrary point systems in the MVP; these can reward volume rather than quality.

### 6.5 Saved projects and following — MVP

Allow developers to follow projects and save opportunities. A followed project can generate relevant updates when new tasks open, meaningful milestones are reached or a requested skill is needed. Provide a single place to manage followed projects and saved work.

Following must not subscribe a user to every repository event. Aggregate routine activity and let users control notification frequency.

### 6.6 Community and maintainer responsiveness — MVP operations

Retention requires human engagement as well as automation. Establish a programme-level operating practice for responding to new contributors, maintaining issues and welcoming first-time participants.

Recommended initial service targets, subject to team capacity:

- Acknowledge new task interest within two working days.
- Provide an initial review of a submitted contribution within five working days.
- Review stale claimed tasks after seven days without meaningful progress.

The system should nudge maintainers, not automatically penalize developers. Escalate overdue reviews to project owners and, where persistent, programme administrators. Allow extensions, reassignment and graceful withdrawal. These are proposed targets, not guaranteed response times.

Later, add mentorship matching, office hours, project demos, maintainer Q&A and focused contribution sprints. These can initially be organized manually with existing tech communities and universities rather than building a social network inside Pipeline.

### 6.7 Financial incentives — phased

Pipeline follows an institutional-first funding model. Verified funding organizations may sponsor projects and specific contributor opportunities. Administrators may enable owner-funded tasks on a per-project basis.

Sponsored tasks should disclose the amount, currency, sponsor, eligibility, deliverables, acceptance criteria and status. A pledge is not a guaranteed payment. Do not label an unfunded or unconfirmed commitment as a payable reward.

For the MVP, record funding commitments and contributor reward allocations if supported by the funding module. Review and approve work through human-controlled workflows. Actual disbursements remain external; any external payment record must be clearly identified as such and supported by appropriate evidence.

After the MVP, integrate Monime for eligible payments and contributor payouts, subject to financial, regulatory, operational and security validation. Include dispute handling, reconciliation and human release approval. The AI must never independently authorize or release funds.

Financial incentives are a supplement to recognition, learning and impact, not a prerequisite for participation.

### 6.8 Career opportunities — post-MVP

Explore partnerships with employers, universities and institutions to recognize verified portfolios, offer internships or mentorship and identify skilled contributors. Users must opt in to being discoverable for recruitment. Do not promise employment or rank candidates solely using opaque AI scores.

### 6.9 Long-term engagement after DPG recognition

Continue recommending maintenance, security updates, documentation improvements, localization, accessibility work and interoperability improvements. Invite experienced contributors and maintainers to mentor new projects. Retain the history of accepted contributions and distinguish ongoing maintenance from initial DPG readiness work.

## 7. Task lifecycle and quality

Recommended lifecycle:

`Draft → Open → Claimed / Assigned → In progress → In review → Accepted / Closed`

Additional states: `Changes requested`, `Withdrawn`, `Reopened`, `Cancelled`.

Task claims should be configurable by maintainers: immediate claim for suitable low-risk tasks or approval-required for complex tasks. Define whether collaboration is allowed and how credit is assigned. Prevent accidental duplicate assignment using transactional checks. Provide a visible link to the canonical GitHub issue where applicable.

AI-generated tasks must be reviewable and deduplicated. Creating or modifying GitHub issues requires appropriate project authorization. GitHub webhook events should update status idempotently, but a merged pull request does not necessarily prove that an entire DPG criterion is met. Reassess the relevant evidence separately.

For non-code contributions, support maintainer-reviewed evidence such as documentation, designs, test reports or translations without requiring an artificial code commit.

## 8. Communication and notification strategy

Use only in-platform notifications and email. WhatsApp and OpenClaw are not part of the agreed architecture.

| Trigger | Recipient | Channel / timing |
|---|---|---|
| Relevant new opportunity | Opted-in contributor | In-app; optional digest |
| Task claim or assignment | Contributor and maintainer | In-app; optional immediate email |
| Review feedback or changes requested | Contributor | In-app; email according to preference |
| Accepted contribution | Contributor | In-app; optional email |
| Review overdue | Maintainer | Scheduled reminder, rate-limited |
| DPG criterion progress | Project owner | In-app; optional digest |
| New sponsored opportunity | Eligible opted-in contributor | In-app; optional digest |
| Weekly progress summary | Opted-in owner or contributor | Weekly email or in-app summary |
| Inactivity with useful next action | Opted-in user | Limited re-engagement email |

Use deep links to the specific task, assessment or review. Deduplicate notifications across triggers, respect timezone and preferences, and suppress irrelevant or repeated messages. Separate operational/security messages from optional engagement communications. Provide unsubscribe and notification settings.

Proposed starting frequency: one weekly digest and at most one inactivity reminder in a rolling seven-day period, stopping after two unanswered reminders until renewed activity or preference change. Test and adjust with user feedback. Do not send empty digests or fabricate urgency.

Example weekly contributor digest:

- Your accepted contributions this week: 2.
- One contribution helped improve a project's documentation evidence.
- Two matching opportunities are available, including one beginner-friendly issue.
- One submission is awaiting maintainer review.

## 9. Re-engagement and inactive projects

Use meaningful activity (task actions, review, accepted work or readiness improvements), not login alone, to identify inactivity. Suggested thresholds are initial hypotheses:

| Inactivity | Response |
|---|---|
| 7 days after claiming a task | Check whether assistance or more time is needed |
| 14 days without contribution activity | Offer a small set of relevant available tasks if opted in |
| 14 days without project progress | Show owner a prioritized next action and blockers |
| 30 days without project activity | Flag for maintainer/programme follow-up and review stale public opportunities |

Do not penalize occasional volunteers, assume abandonment or automatically remove a project merely because it is inactive. Consider project cadence, vacations, dependencies and user preferences. Administrators should be able to intervene when a project is repeatedly unresponsive.

## 10. Product surfaces

| Screen | Retention functionality |
|---|---|
| Contributor home | Recommended opportunities, active work, review status and next action |
| Explore projects | Search, filters, readiness, recent activity and open contribution opportunities |
| Project public profile | SDG alignment, readiness, approved activity, contributors, tasks and follow action |
| Opportunity detail | Deliverable, acceptance criteria, maintainer, GitHub link, claim/save action and reward status |
| My contributions | Active, awaiting review, accepted and withdrawn work |
| Contributor profile | Verified portfolio, skills, visibility settings and share action |
| Project owner dashboard | Readiness, criteria, recommended tasks, contributors and review queue |
| Notifications | Actionable updates, read status and preference controls |
| Admin dashboard | Stale projects/issues, overdue reviews, reports, disputes and retention trends |

Keep interfaces minimal. Prioritize the next meaningful action, clear status and readable tables over decorative charts, gamification widgets or excessive AI branding.

## 11. Technical implementation

Retain the agreed stack: Next.js on Vercel, NextAuth (Auth.js), TypeScript, Prisma and PostgreSQL; self-hosted Mastra and background workers on AWS EC2; Redis/BullMQ for asynchronous jobs. GitHub Apps provide scoped repository authorization separately from GitHub sign-in.

### Agent responsibilities

| Agent | Retention responsibility |
|---|---|
| Community Agent | Recommendations, engagement summaries and re-engagement suggestions |
| Engineering Agent | Actionable issue generation, task context and repository event processing |
| Compliance Agent | Evidence-based readiness reassessment and progress explanations |
| Funding Agent | Sponsored task/milestone proposals and completion evidence, no payment authority |
| Application Agent | Show application preparation progress and identify missing information |

Use deterministic application services for permissions, task state transitions, notification delivery, rate limits and eligibility. Mastra agents should generate structured recommendations and summaries within controlled workflows, not own the authoritative business state.

### Event-driven workflow

1. Next.js records a user action or validates a signed GitHub webhook.
2. Persist the event and enqueue work reliably (transactional outbox or equivalent retry/reconciliation mechanism).
3. EC2 worker processes relevant jobs and invokes Mastra only when useful.
4. Validate outputs, enforce permissions and persist structured findings with evidence.
5. Generate eligible notifications and dispatch email using a configurable provider.
6. Surface updated data in the web application.

Use idempotency keys, bounded retries, dead-letter handling, job monitoring and periodic reconciliation. Validate the selected Redis hosting configuration for BullMQ compatibility before deployment. Avoid continuously polling every repository or running AI for every click.

### Suggested data entities

- UserProfile, Skill, UserSkill, ProjectFollow, SavedOpportunity
- ContributionTask, TaskClaim, ContributionSubmission, ContributionReview
- VerifiedContribution, ContributionEvidence, ProjectActivity
- Recommendation, Notification, NotificationPreference, DeliveryAttempt
- FundingCommitment, SponsoredTaskAllocation (where funding module supports them)
- EngagementEvent, AuditEvent, AgentRun

These are logical entities, not a finalized database schema. Reuse existing PRD entities where appropriate. Store project/organization ownership, authorization context, timestamps, source identifiers and audit history. Avoid collecting unnecessary personal data.

## 12. Measurement and evaluation

**Proposed north-star metric:** Monthly unique contributors with at least one meaningful accepted contribution. Report complementary project-owner progress so the metric does not encourage splitting work artificially.

| Metric | Definition |
|---|---|
| Contributor activation | New contributors submitting substantive work within 14 days / eligible new contributors |
| First accepted contribution | New contributors with accepted work within 30 days / eligible new contributors |
| D7 / D30 contributor retention | Activated contributors with meaningful activity in days 7–13 / 30–36 after activation, respectively, divided by activated users with sufficient observation time |
| Repeat contributor rate | Contributors with accepted work in a month who also have prior accepted work / contributors with accepted work that month |
| Time to first accepted contribution | Median elapsed time from registration to first accepted work among those reaching it; report completion rate alongside |
| Task completion rate | Claimed tasks accepted within a defined observation period / eligible claimed tasks |
| Review turnaround | Median and 90th-percentile time from submission to first substantive maintainer review |
| Active project rate | Approved projects with meaningful activity during the past 30 days / approved projects |
| Readiness progression | Change in criteria assessed as met across a fixed cohort, with reassessment methodology disclosed |
| Recommendation effectiveness | Recommended task views leading to a valid claim and accepted contribution, tracked separately |
| Notification health | Opt-out, complaint and delivery failure rates; meaningful actions after notifications |

Segment metrics by new/returning contributor, role, experience, project and sponsored/non-sponsored work where sample sizes and privacy allow. Separate registration cohorts from activation cohorts and exclude test accounts, spam and duplicate events. Report denominators and observation periods. Do not confuse notification opens or page views with meaningful contribution.

Start by collecting a baseline from the pilot. Set targets after observing real behavior rather than inventing benchmarks. Review results monthly and conduct short interviews with active contributors, inactive contributors and maintainers. For small cohorts, qualitative evidence may be more useful than formal A/B testing.

## 13. Governance, privacy and abuse prevention

Pipeline itself must meet applicable DPG Standard requirements, including the relevant do-no-harm, privacy, security, ownership and documentation obligations. Retention functionality must not undermine these commitments.

- Do not reward spam, superficial pull requests or duplicate submissions; verify accepted work and allow appeals.
- Apply scoped GitHub permissions and role-based access checks to every project action.
- Treat repository content as untrusted input; defend against prompt injection and prevent agents from accessing or exposing secrets.
- Keep private repository evidence and personal information out of public feeds and AI summaries unless specifically authorized.
- Document data collection, retention, deletion, access and correction procedures; support applicable GDPR and other privacy obligations.
- Provide opt-out controls for optional engagement communications and avoid manipulative streaks, artificial urgency or punitive inactivity scoring.
- Make recommendation and contribution verification rules understandable; allow users to correct inaccurate AI findings.
- Maintain human authority for project approval, contribution acceptance, funding release and DPG application submission.
- Provide reporting, moderation and dispute pathways for harassment, unfair credit, misleading rewards or abusive maintainers.
- Publish relevant contribution guidelines, code of conduct, security policy and architecture documentation for Pipeline itself.

## 14. Phased delivery plan

| Phase | Deliverables | Exit condition |
|---|---|---|
| MVP foundation | Profiles, project/task discovery, filters, task lifecycle, GitHub synchronization, verified contribution history, following/saving, in-app notifications and preferences | An approved project can publish a task and a contributor can discover, complete and receive verified credit for it |
| MVP engagement | Community Agent recommendations, prioritized next actions, email digests, review reminders, stale task handling, basic analytics and pilot operations | End-to-end engagement loop functions with opt-out, auditability and measurable repeat participation |
| Post-MVP community | Mentorship, contribution sprints, richer shareable portfolios, project spotlights and career partnerships | Demonstrated demand and adequate maintainer/programme capacity |
| Post-MVP funding | Monime integration, payout and reconciliation workflows, sponsored task enhancements and disputes | Payment provider and regulatory/security readiness validated; human approval controls tested |
| Ongoing optimization | Recommendation improvements, onboarding refinements and ongoing DPG maintenance opportunities | Changes supported by user research and measured outcomes |

The phases describe dependencies and scope, not a committed calendar or staffing estimate.

## 15. MVP acceptance criteria

- An approved project owner can create or approve a contribution task with a clear deliverable and acceptance criteria.
- A contributor can discover, filter, save and request or claim an available task.
- The platform prevents conflicting claims unless collaboration is explicitly enabled.
- GitHub events synchronize safely and duplicate events do not create duplicate credit or notifications.
- A maintainer can review work, request changes, accept or reject it with a reason.
- Accepted work appears in the contributor's verified history with traceable evidence and correct privacy controls.
- Recommendations include a relevant reason and exclude unavailable opportunities.
- Project owners see meaningful readiness progress and outstanding actions without implying official DPG approval.
- Users can control optional notifications and unsubscribe from engagement email.
- Administrators can identify stale tasks, overdue reviews and reported abuse.
- Funding commitments are distinguished from disbursed money; no integrated payments are required for MVP launch.
- Retention events are measurable without unnecessary personal data collection.
- Critical permission boundaries, idempotency, notification opt-out and contribution verification are covered by tests.

## 16. Pilot operating plan

Start with a proposed small cohort of 10–15 approved projects, subject to programme capacity. Recruit a mix of maintainers, students, experienced engineers and non-code contributors through existing communities and universities. Ensure each participating project has a reachable maintainer, contribution guidelines and a small set of well-scoped opportunities before inviting contributors.

During the pilot, review outstanding tasks and review delays weekly. Ask first-time contributors what blocked or helped them. Feature real accepted work and project progress only with appropriate permission. Use feedback to improve task quality and onboarding before increasing the number of projects.

The pilot should prove that developers return to contribute even when tasks are unpaid. It should also identify where institutional funding could remove genuine bottlenecks.

## 17. Decisions and boundaries

Already agreed: institutional-first funding with administrator-controlled owner funding, Monime deferred, human approval of consequential decisions, Mastra as agent framework, email/in-app engagement only, and Pipeline's own DPG compliance by design.

Proposed in this document: retention metrics and observation windows, reminder cadence, response targets, task-claim rules, pilot cohort size, public profile controls and phased prioritization. Validate these with the team and pilot users before treating them as fixed policy.

Not covered: broad acquisition/marketing campaigns, financial sustainability, existing data migration, detailed payment implementation and formal ecosystem impact reporting. This is a standalone retention strategy, not a replacement for the main Pipeline PRD.

## 18. Strategic principle

**Make every meaningful contribution lead to visible progress, credible recognition and a relevant next opportunity.**

Developers should come back because Pipeline helps them do better work, grow professionally and build public goods that matter — not because the platform demands their attention.
