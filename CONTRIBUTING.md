# Contributing

Thanks for helping. By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- Bugs and small fixes: open a pull request directly, or an issue if you are unsure.
- Features and anything touching architecture, data handling or security: open an issue first so we can agree on
  the approach (see [GOVERNANCE.md](GOVERNANCE.md#decisions)).
- Security problems: **do not** open an issue; follow [SECURITY.md](SECURITY.md).

## Development setup

See the [README](README.md) for the full setup. In short: Node 26 (`.nvmrc`), pnpm 12, Docker.

```sh
pnpm install
docker compose up -d postgres redis s3 mailpit
cp .env.example .env   # local stand-ins need no real credentials
pnpm db:migrate && pnpm --filter @pipeline/agents mastra:migrate && pnpm db:seed
pnpm dev
```

## Making a change

1. Branch from `main`.
2. Follow the layering rules in [`docs/architecture/layers.md`](docs/architecture/layers.md): only `packages/db`
   imports Prisma, `packages/domain` has no framework or `process.env`, routes call services. The linter enforces this.
3. Add or update tests next to the code you change. Integration tests use Testcontainers, so Docker must be running.
4. Before pushing: `pnpm lint && pnpm exec prettier --check . && pnpm typecheck && pnpm test`.
5. Keep commits focused, one concern each, with a conventional prefix (`feat(web): …`, `fix(db): …`, `docs: …`).
6. Open a pull request describing what and why, and how you tested it. CI and the security scans must pass.

Schema changes need a Prisma migration (`pnpm --filter @pipeline/db exec prisma migrate dev --name …`) and must be
backward compatible with the running app (expand, deploy, then contract).

## Licensing of contributions

Contributions are accepted under the project's license (see `LICENSE`, decision D-01) on an inbound = outbound basis.
You confirm you have the right to submit the work. AI-assisted contributions are fine; you are responsible for
reviewing them and for their licensing.
