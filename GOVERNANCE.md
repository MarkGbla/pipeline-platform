# Governance

## Ownership

Pipeline is owned by **[owner to be confirmed — see `docs/architecture/decisions.md`, D-02]**, which holds the
copyright in the project's original code and the right to set its direction. Contributions stay under the project's
license (inbound = outbound, see [CONTRIBUTING.md](CONTRIBUTING.md)); no copyright assignment is required.

## Roles

| Role | Who | Can |
| --- | --- | --- |
| Contributor | anyone who opens an issue or pull request | propose changes |
| Maintainer | listed below | review and merge, triage, cut releases, handle conduct and security reports |
| Lead maintainer | listed below | break ties, appoint and remove maintainers, own releases and the DPG evidence register |

### Maintainers

| GitHub | Role |
| --- | --- |
| @saidubundukamara | Lead maintainer |

A contributor with a sustained record of quality contributions can be nominated by any maintainer; the lead
maintainer decides after asking the other maintainers. Maintainers inactive for six months move to emeritus.

## Decisions

- Day-to-day changes: one maintainer approval on a pull request, with CI green.
- Changes to architecture, data handling, security posture, licensing or this document: an ADR or decision record in
  `docs/architecture/` and approval from the lead maintainer, open for comment for at least five working days.
- We aim for consensus; when it cannot be reached, the lead maintainer decides and records why.
- AI tooling may draft code and documents, but a human maintainer reviews and merges every change, and decides on
  admissions, assessments and anything listed as human authority in PRD §12.2.

## Contacts

| Purpose | Contact |
| --- | --- |
| Security reports | GitHub private vulnerability reporting (see [SECURITY.md](SECURITY.md)); email: _to be confirmed (D-07)_ |
| Code of conduct reports | _to be confirmed (D-07)_ |
| Privacy requests | _to be confirmed (D-07)_ |

## Changes to this document

Follow the "architecture, data handling…" rule above.
