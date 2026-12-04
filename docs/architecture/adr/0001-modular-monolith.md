# ADR-0001: Modular monolith, two deployables

**Status:** accepted (fixed by the PRD) · 2026-12-04

One repository, one TypeScript codebase, two deployables: `apps/web` (Next.js on Vercel) and `apps/worker`
(Node on EC2/Docker). Modules are folders in `packages/domain`, not services. This keeps one schema, one
transaction boundary and one deploy story while the product is small. Splitting a module out later is possible
because modules talk through services and events, not shared tables.
