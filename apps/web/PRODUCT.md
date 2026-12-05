# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Project owners and maintainers** (primary): people running promising open-source projects, often small teams in
  low-resource settings, who want their project recognized as a Digital Public Good but lack the time or expertise to
  read the DPG Standard alone. Many read English as a second language and work on slow connections.
- **Contributors**: developers and non-code contributors looking for meaningful, well-scoped work they get credit for.
- **Institutions / funders**: verified organizations that discover projects, propose funding and track milestones.
- **Platform admins**: review admissions, verify organizations, moderate, handle appeals (separate admin host).

## Product Purpose

Help open-source projects move from eligibility screening to readiness for DPG Alliance recognition: evidence-based
assessment against the nine DPG indicators, AI-assisted guidance and task roadmaps, contributor matching,
milestone-based funding and a prepared application draft the owner reviews and submits themselves.

## Positioning

An accelerator, not a directory: Pipeline reads the repository, finds the gaps against the DPG Standard, explains them,
turns them into tasks contributors can pick up, and assembles the application evidence as work lands. Pipeline is
itself open source (MIT, Christex Foundation) and built to meet the DPG Standard.

## Operating Context

GitHub-centred: a GitHub App connects repositories and reassessment follows repository events. Work happens in GitHub;
Pipeline records and verifies it. Application submission to the DPGA is manual. Funding is commitments and milestones,
not payments.

## Capabilities and Constraints

- Pipeline does not certify, guarantee recognition, hold funds or submit applications.
- Always label: AI-generated guidance, internal readiness vs external recognition, funding commitment vs payment.
- Evidence respects its visibility; private evidence never appears publicly. Public pages never show emails.
- AI can be unavailable: every human path works without it.
- English first, i18n-ready (next-intl, `messages/en.json`).

## Brand Commitments

- Name: Pipeline. Owner: Christex Foundation. Original brand from github.com/christex-foundation/pipeline: lime
  uppercase PIPELINE wordmark, dark presentation.
- Voice: plain and direct. Short sentences, everyday words, explain the DPG Standard rather than assume it.
- Landing leads with project owners; contributors and funders follow.

## Evidence on Hand

- Live approved projects from the database (sections hide when empty).
- Christex Foundation as the organization behind Pipeline.
- Pipeline is open source on GitHub and aims to meet the DPG Standard (not certified).
- No testimonials, partner logos, usage numbers or growth stats exist: never invent them.

## Product Principles

1. Honest by default: show real data or nothing; never imply certification or payment.
2. Explain, then ask: every requirement comes with why and what to do next.
3. Works for everyone: low bandwidth, keyboard and screen reader, no color-only status.
4. The human decides: AI suggests and drafts; owners, reviewers and admins decide.

## Accessibility & Inclusion

WCAG 2.2 AA (axe scan covers every route in e2e). Low-bandwidth friendly (3G page-weight test). Respect
prefers-reduced-motion. No color-only status indicators.
