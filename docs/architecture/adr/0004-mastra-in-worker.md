# ADR-0004: Mastra runs inside the worker

**Status:** accepted (fixed by the PRD) · 2026-12-04 · implementation in P0.6

Agents and workflows run self-hosted in the persistent worker, never in Vercel functions: long runs, suspend/resume
and budgets need a durable process. Agent tools receive services and an agent `Actor`, never repositories, so
the same authorization applies to AI and humans.
