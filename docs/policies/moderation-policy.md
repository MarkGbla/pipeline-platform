# Moderation policy

> Draft text pending legal review.

## Who moderates

Platform admins (`moderation.decide`, which needs a recent second-factor step-up). Every decision is written to the audit log with its reason.

## Reports

1. A signed-in user reports a public project or contributor profile with a reason from the [community guidelines](community-guidelines.md).
2. Open reports appear oldest first at `/admin/moderation`. All open reports on the same target are decided together.
3. The moderator either **dismisses** the reports or **acts**, and must write a reason (at least 10 characters) either way.

| Target | Action | Effect |
| --- | --- | --- |
| Project | Suspend | Project state → `SUSPENDED`: hidden from public discovery; the team keeps access to their workspace |
| Contributor profile | Hide | Public portfolio returns 404; the account keeps working |

Account-wide suspension stays a separate admin action outside this queue.

## Notice

The affected person (project owner, or the contributor) gets an in-app notice and an email that cannot be turned off. It states the reason and links to the appeal page. Moderator identities are not shown to them.

## Appeals

- One appeal per action, from the affected person, at `/appeals/<action id>`.
- Decided by a **different** moderator from the one who acted (enforced in code).
- **Reverse**: the project returns to `APPROVED`, or the profile becomes visible again. **Uphold**: no change.
- Either way the moderator writes a note, and the person is notified with it.

## Anti-abuse limits

| What | Limit |
| --- | --- |
| Reports | 10 per user per hour |
| Magic-link sign-in emails | 5 per address per hour |
| Task assignment requests | 10 per user per day |
| Assistant questions | 20 per user per hour |
| Contributor profiles | Spam heuristics block link-stuffed or repetitive text and reserved handles |

Limits live in `packages/domain/src/shared/rate-limit.ts`.
