# Agent platform

Agents live in `packages/agents` and are reached only through domain ports (for example `EligibilityScreener`).
The domain never calls a model, and agents never touch the database: provenance is written by the caller.

| Rule | Where |
| --- | --- |
| Only registered agents run; each has a model tier, output-token cap and timeout | `src/platform/registry.ts` |
| Kill switch: `AI_ENABLED=false` (all) or `AI_DISABLED_AGENTS=a,b` | `parseAiSwitch`, read by the worker at start-up |
| Owner and repository text enters prompts only inside `<untrusted>` blocks, redacted and unable to close the block | `src/platform/untrusted.ts` |
| Model output is schema-checked; invalid output is a failure, never stored | `src/platform/run-agent.ts` |
| Every call, success or failure, becomes an `AgentRun` (provider, model, tokens, latency, project, correlation id) | worker `recordRun` |
| Red-team inputs (injections, secrets) are a test fixture every prompt builder must pass | `test/fixtures/red-team.ts` |

## Agents

- **compliance-eligibility** (P1.5): advisory screening of a submitted project from its form and, when connected,
  the primary repository's file list and README. If it is off or fails, the project still reaches human review,
  flagged "screening unavailable". It never decides admission and never calls a project a DPG.
- **summarizer** (P0.6 demo): structured draft plus human approval with suspend/resume.
