# Layers: repository and service pattern

The full rules are in `IMPLEMENTATION_PLAN.md` §3. This page is the short version a contributor needs.

| Layer | Lives in | Does | Never |
|---|---|---|---|
| Entry points | `apps/web` route handlers, server actions, RSC pages; `apps/worker` processors; `packages/agents` tools | Validate input (Zod), build the `Actor`, call **one** service method, map errors | Import `@pipeline/db` or Prisma; hold business rules |
| Services | `packages/domain` | Authorization (`assertCan`), state machines, invariants, transactions via `uow.run`, outbox and audit writes | Import Prisma, `next`, `next-auth`, `bullmq`, `@mastra/*`; read `process.env` |
| Repositories | `packages/db` | All DB reads/writes for one aggregate, explicit `select` for public reads, optimistic guards | Authorize, apply business rules, call external services |
| Adapters | `packages/integrations` | GitHub, email, AI, storage behind ports in `packages/domain/ports` | Touch the database |

**Composition roots** — `apps/web/src/server/container.ts` and `apps/worker/src/container.ts` — are the only
files outside `packages/db` that import `@pipeline/db`. Nothing else creates a Prisma client.

## Enforcement

- `eslint.config.mjs` encodes the import rules above (`pnpm lint`).
- `pnpm check:prisma-imports` fails if any file outside `packages/db` imports the Prisma client (runs in `pnpm lint` and CI).

## Reference slice

`GET /api/v1/sdgs` touches every layer and is the template for new endpoints:

```
apps/web/src/app/api/v1/sdgs/route.ts      apiHandler → services.sdgs.list(actor)
packages/domain/src/sdg/sdg.service.ts     service (unit test with a fake uow)
packages/db/src/repositories/sdg.repository.ts   repository (integration test, real Postgres)
```

## Errors

Services throw `DomainError` subclasses with a stable code (e.g. `project.not_found`). `apiHandler` maps the
kind to an HTTP status (`packages/contracts/src/errors.ts`) and returns `{ error: { code, message } }`. Use
`assertCan(..., { hideAs: 'not_found' })` on private resources so a denial looks like a missing record.
