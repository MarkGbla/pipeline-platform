# PRD v2: what we don't have yet

Compared on 2026-12-06 against [PRD_V2.md](https://github.com/christex-foundation/pipeline/blob/main/docs/PRD_V2.md) (christex-foundation/pipeline). Only gaps are listed. Requirement numbers are the PRD's own (FR = functional requirement).

Open gaps come first, numbered. Gaps we have closed are listed under [Done](#done) at the end, with what was built.

## 1. Readiness findings in public

**PRD:** Product Vision ("what is blocking it, what work remains"); Project Page "latest evaluation report"; DPG Evaluation surface ("understand the parsed structured findings", "see whether an evaluation is in progress").

The public page shows the readiness score, counts by status and each indicator's status. The detailed findings live only in the owner's private workspace dashboard. Missing:

- **A public view of the latest evaluation's findings:** what each unmet indicator is blocked by and what work remains, in plain words, without private evidence.
- **An "evaluation in progress" state on the public page** while a run is queued or running.

## 2. A "needs funding or support" signal

**PRD:** Pillar 5; FR 21; Explore and Project Page "support-needed signals"; In Scope "funding needed, without payment handling".

Funding today is a funder-initiated flow (verified funders propose funding; agreements and milestones follow). Missing:

- **A project owner can mark the project as needing funding or support,** for example funding, maintainers, design or translation, with an optional short note.
- **That signal on the public project page.**
- **That signal on Explore cards,** and a way to filter by it.

## 3. A stored full evaluation report

**PRD:** FR 10; Evaluator Integration ("persisted storage of full markdown reports", "display of the latest report on the project page").

Each assessment run stores structured results: indicators, rule results, evidence and readiness. Missing:

- **A full human-readable report saved per run,** as markdown or an equivalent document.
- **A way to view or download that report** from the project page or the workspace.

## 4. Success metrics not yet measured

**PRD:** Success Metrics.

The admin overview has counts for projects in review, live and accepted, contributors, a readiness distribution and funding totals. Missing:

- **Projects with a valid connected GitHub repository**, as a count or share.
- **Projects with at least one completed evaluation.**
- **Time from project creation to first evaluation.**
- **Projects whose readiness is improving over time,** comparing runs.
- **Merged PRs that triggered a re-evaluation.** Today re-evaluation happens through the push sync, but it isn't counted.
- **Comment and feedback interactions.** People can comment now, but nothing counts comments over time.
- **Contributor actions that started from GitHub-linked work,** such as issues claimed and PRs merged against tasks.
- **Projects that reached DPG-ready status** over time, as a trend rather than a current snapshot.

## Done

Closed gaps, newest first. Each lists what was built against the PRD's ask.

### Owner-written project updates (2026-12-06)

**PRD:** In Scope "manual project updates, with GitHub activity treated as the primary progress signal"; FR 15.

- **Owners and maintainers post short updates** (a title and a few lines) from an **Updates** tab in the project workspace, shown once the project is accepted and public. The team can remove them there; the public page links the team to that tab with "Manage updates".
- **On the public project page** as a dated timeline, newest first, placed right below GitHub activity. The section stays hidden from visitors until there is an update.
- **Limits and privacy:** 10 updates a day per project. Updates speak for the project, so they show no author; if the author's account is deleted, the updates stay without one.

### GitHub activity on the public project page (2026-12-06)

**PRD:** Pillar 2 ("GitHub is the canonical progress signal"); FR 13, 14, 15; Project Page surface.

- **Repository context:** an "On GitHub" section shows the connected repository as `owner / name` with a Public badge, its default branch, the last push, when the snapshot was last updated, and a link to GitHub.
- **Recent GitHub activity:** the last three commits on the default branch (author, message, short hash) and the three most recently updated pull requests (open, merged or closed), with open counts.
- **The repository's open GitHub issues:** the newest three, with the open count and a link to all of them.
- **GitHub as the lead signal:** the section sits right after readiness, above the activity feed and discussion.
- **How it works:** the background sync stores a snapshot per repository on every push, at least daily, and within about 10 minutes of a pull request or issue being opened, closed or reopened. Public pages never call GitHub. Only public, connected repositories of public projects are shown.

### Explore sorting and momentum signals (2026-12-06)

**PRD:** Pillar 3 ("feel like Product Hunt"); FR 4, 6, 7; Explore surface.

- **Sort options:** Newest, Closest to ready and Most active, plus Best match when searching. Unassessed projects sort last by readiness. The public API takes the same `sort`.
- **Momentum on each card:** verified contributions (merged PRs and accepted tasks) in the last 30 days, shown on Explore cards when there are any, and used by the Most active sort.
- **Launch context on each card:** "Accepted 3 days ago" next to the project type on Explore.
- **Not done here:** the support-needed indicator on cards. It needs the owner signal from section 2 first.

### Comments and feedback on project pages (2026-12-06)

**PRD:** FR 16, 17, 18; Project Page surface.

- **Public discussion** on each project page, newest first. Anyone can read; people with a public contributor profile can comment.
- **Team and moderation:** owners and maintainers get a Team badge and can remove comments; authors can remove their own. Comments can be reported, hidden by moderators and restored on appeal.
- **Abuse limits:** 10 comments an hour per person, plus the spam checks used elsewhere.
- **On Explore cards:** the comment count.
