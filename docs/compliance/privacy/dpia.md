# Data protection impact and harm assessment

Draft for review by the owner and counsel (👤). Method: describe the processing, assess necessity, identify risks to
people, and record the measures that reduce them.

## Processing in scope

Accounts, project and contributor data, repository analysis, AI-assisted assessment and drafting, funding records and
public profiles (see processing-register.md). No special-category data is requested. Children are not a target
audience (👤 confirm a minimum age in the terms).

## Necessity and proportionality

- Sign-in collects only name, email and avatar from the provider; GitHub login scope is `read:user user:email`.
- Repository access goes through a GitHub App the owner installs, scoped to chosen repositories.
- Public profiles are opt-in per field; contributions show names only with attribution opt-in.
- AI receives only the text a task needs, after redaction; nothing is used for training.

## Risks and measures

| Risk to people | Likelihood / severity | Measures | Residual |
| --- | --- | --- | --- |
| Exposure of private project data to other users | low / high | capability checks in every service, `not_found` for non-members, tests per capability | low |
| Re-identification of contributors from repository data | medium / medium | attribution opt-in, GitHub ids removed on deletion, no public email anywhere | low |
| Leakage through AI providers | low / high | redaction, no prompts stored, zero-retention settings, self-hosted model option | low (depends on provider settings 👤) |
| Wrong or harmful AI output affecting decisions (admission, funding) | medium / medium | AI only recommends; people decide with stated reasons; labels on every AI output | low |
| Harassment or doxxing through public profiles or reports | low / high | opt-in fields, moderation queue, appeals, rate limits on reports | low |
| False claims of DPG status harming adopters | low / medium | "internal readiness" labels; recognition only after admin verification of the registry | low |
| Financial harm from fraudulent funders | low / high | org verification, two-party approval of the same version, no payments through Pipeline | low |
| Excessive retention | medium / low | daily purges; proposed retention schedule for legal review | medium until D-09 is decided 👤 |

## Harm assessment (DPG indicator 9)

Pipeline doesn't collect PII beyond accounts and contributor profiles, doesn't host user-generated content beyond
project descriptions and evidence links, and has no direct interactions with children. Safeguards: community
guidelines, moderation and appeals (`docs/policies/`), and privacy controls above.

## Sign-off

👤 Owner and counsel to review, decide the open retention periods and sign here before release.
