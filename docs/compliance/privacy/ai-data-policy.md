# AI data policy

Supersedes the proposal in `docs/architecture/decisions.md` (D-05) with what is built.

## What reaches a model

Only text a task needs: project summaries and descriptions, assessment findings, repository file paths and excerpts,
gap and task text, milestone criteria and evidence notes, application evidence. Every user- or repository-supplied
string is wrapped as untrusted and passed through `redact()`, which removes tokens and keys (GitHub, Anthropic, AWS,
private keys, `password =` assignments) and email addresses.

## What never reaches a model

Session and OAuth tokens, API keys, TOTP secrets, other users' personal data, private data of other projects, payment
or bank details (none are collected).

## What Pipeline stores

`AgentRun` keeps the model id, token counts, latency and status, not prompts or outputs. Outputs are stored only as
validated, structured domain results (drafts, recommendations) that people review.

## Authority

Agents have no tools. They draft and recommend; people decide (admission, assessments, milestones, funding,
applications). Citations that don't match the evidence given are dropped. The kill switch and per-agent disable stop
every agent before a model call (tested).

## Provider settings per deployment (👤)

| Setting | Required value | Where to record it |
| --- | --- | --- |
| Training on inputs | off (commercial API terms) | deployment record |
| Data retention | zero-data retention where offered; otherwise the shortest available | deployment record |
| Region | provider default unless residency is required | deployment record |
| Self-hosted option | `MODEL_PROVIDER=openai-compatible` with a local model keeps all data in-house | `docs/operations/self-hosting.md` |
