# Pipeline

Helps open-source projects become digital public goods: admission, DPG readiness assessment, task roadmaps,
contributors, funding and application preparation. Plan: [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md).

## Stack

Next.js 16 · React 19 · Tailwind 4 · TypeScript 6 · Prisma 7 / PostgreSQL · BullMQ / Redis · Mastra · pnpm + Turborepo.
Architecture: [`docs/architecture/layers.md`](docs/architecture/layers.md) and the diagrams in `docs/architecture/stack-diagram/`.

## Getting started

Requires Node 26 (`.nvmrc`), pnpm 12 and Docker.

Full walkthrough, testing and troubleshooting: [`docs/development/setup.md`](docs/development/setup.md).

```bash
cp .env.example .env && cp .env.example packages/db/.env && cp .env.example apps/web/.env.local
docker compose up -d postgres redis s3 mailpit
pnpm install
pnpm db:migrate && pnpm db:seed
pnpm dev            # web on :3000, worker in watch mode
```

Sign in at http://localhost:3000 with an email link (read it in Mailpit at http://localhost:8025). Make yourself an
admin with `pnpm db:seed:admin you@example.org`; with `ADMIN_HOST=admin.localhost:3000` the admin area is at
http://admin.localhost:3000 and has its own sign-in.

Everything in containers, no cloud credentials: `docker compose --profile app up --build`.

## Scripts

`pnpm dev | build | typecheck | lint | test | db:migrate | db:seed | format`
