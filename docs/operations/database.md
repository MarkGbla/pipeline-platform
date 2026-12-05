# Database

PostgreSQL via Prisma 7 (`packages/db`). Supabase hosts Postgres in staging/production; Compose runs it locally.

## Roles

| Role | Used by | Rights |
|---|---|---|
| `pipeline_migrator` | `prisma migrate deploy`, seed | Owns the `public` schema (DDL) |
| `pipeline_app` | web and worker at runtime | `SELECT/INSERT/UPDATE/DELETE` on tables via default privileges; **no** `UPDATE/DELETE/TRUNCATE` on `AuditEvent` |

Locally, `docker/postgres/init.sql` creates both roles the first time the volume is created. On Supabase, run the
same statements once as the `postgres` user (drop `CREATEDB`, use generated passwords), then run migrations as
`pipeline_migrator` so the default privileges apply to every table it creates.

## Connections

- `DATABASE_URL` — runtime, as `pipeline_app`. Hosted: the Supabase **pooler in transaction mode**.
- `MIGRATE_DATABASE_URL` — migrations and seed, as `pipeline_migrator`, over a **direct** connection.

## Commands

```bash
docker compose up -d postgres            # local database
pnpm db:migrate                          # apply migrations (prisma migrate deploy)
pnpm --filter @pipeline/db migrate:dev   # create a migration after a schema change
pnpm db:seed                             # 17 SDGs (reference data; safe to re-run)
pnpm db:seed:admin you@example.org       # grant ADMIN (--role MODERATOR, --revoke, --reason "...")
```

The Prisma config reads `packages/db/.env`. Copy `.env.example` there and to the repo root.

## Conventions

UUID v7 keys, `createdAt`/`updatedAt`, `revision` on mutable aggregates, enums for states, unique constraints on
external IDs and dedupe keys, no cascade deletes on audit or evidence tables.

## Tests

Repository tests start a throwaway `postgres:18-alpine` with Testcontainers and apply the real migrations, so
Docker must be running for `pnpm test`.
