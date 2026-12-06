# PRD v2: what we don't have yet

Compared on 2026-12-06 against [PRD_V2.md](https://github.com/christex-foundation/pipeline/blob/main/docs/PRD_V2.md) (christex-foundation/pipeline). Only gaps are listed. Requirement numbers are the PRD's own (FR = functional requirement).

Updated 2026-12-06: comments and feedback on project pages (FR 16-18) are built and no longer listed. The sections below were renumbered.

## 1. Explore sorting and momentum signals

**PRD:** Pillar 3 ("feel like Product Hunt"); FR 4, 6, 7; Explore surface.

Explore lists newest-accepted first, with search, SDG, category and readiness-range filters. Missing:

- **Sort options:** by recency, by readiness, and by activity. Today there is a single fixed order and readiness is only a filter.
- **A recent-activity or momentum signal on each card**, such as merged PRs or commits in the last 30 days.
- **Launch and recency context on each card**, such as "Accepted 3 days ago" or "Updated this week".
- **A support-needed indicator on each card** (see section 4).

## 2. GitHub activity on the public project page

**PRD:** Pillar 2 ("GitHub is the canonical progress signal"); FR 13, 14, 15; Project Page surface.

The public page has an activity feed of tasks, assessments and verified contributions, and a "Source code" link. Missing:

- **Repository context:** the connected repository's name, link, default branch and last sync, shown as part of the project rather than only as a free-form link.
- **Recent GitHub activity** beyond verified contributions: recent commits or pushes, merged and open pull requests, and when the repo was last active.
- **The repository's open GitHub issues.** Today only Pipeline tasks are listed, on `/tasks`. The repo's own issues are not.
- **GitHub activity as the lead signal in the page's story,** placed more prominently than other updates (FR 15).

## 3. Readiness findings in public

**PRD:** Product Vision ("what is blocking it, what work remains"); Project Page "latest evaluation report"; DPG Evaluation surface ("understand the parsed structured findings", "see whether an evaluation is in progress").

The public page shows the readiness score, counts by status and each indicator's status. The detailed findings live only in the owner's private workspace dashboard. Missing:

- **A public view of the latest evaluation's findings:** what each unmet indicator is blocked by and what work remains, in plain words, without private evidence.
- **An "evaluation in progress" state on the public page** while a run is queued or running.

## 4. A "needs funding or support" signal

**PRD:** Pillar 5; FR 21; Explore and Project Page "support-needed signals"; In Scope "funding needed, without payment handling".

Funding today is a funder-initiated flow (verified funders propose funding; agreements and milestones follow). Missing:

- **A project owner can mark the project as needing funding or support,** for example funding, maintainers, design or translation, with an optional short note.
- **That signal on the public project page.**
- **That signal on Explore cards,** and a way to filter by it.

## 5. A stored full evaluation report

**PRD:** FR 10; Evaluator Integration ("persisted storage of full markdown reports", "display of the latest report on the project page").

Each assessment run stores structured results: indicators, rule results, evidence and readiness. Missing:

- **A full human-readable report saved per run,** as markdown or an equivalent document.
- **A way to view or download that report** from the project page or the workspace.

## 6. Owner-written project updates

**PRD:** In Scope "manual project updates, with GitHub activity treated as the primary progress signal"; FR 15.

Missing:

- **Owners and maintainers posting short updates** on their project (a changelog-style "what's new").
- **Those updates on the public project page,** ranked below GitHub activity.

## 7. Success metrics not yet measured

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
