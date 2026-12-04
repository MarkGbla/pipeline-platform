# Environments and deployment

| Environment | Web | Worker | Postgres / Redis | Trigger |
| --- | --- | --- | --- | --- |
| `local` | `pnpm dev` or Compose `app` profile | Compose or `pnpm --filter @pipeline/worker dev` | Compose | — |
| `preview` | Vercel preview per PR | shared **staging** worker | staging database (Neon/Supabase branch optional) | every PR |
| `staging` | Vercel, staging domain | EC2 via `deploy-worker` (environment `staging`) | managed Postgres + Upstash/ElastiCache | merge to `main`, then manual worker deploy |
| `production` | Vercel, production domain | EC2 via `deploy-worker` (environment `production`, required reviewers) | managed Postgres + Redis | release |

Keep web, worker, Postgres and Redis in the same region (or adjacent ones). Everything goes over TLS: `sslmode=require` on
Postgres URLs, `rediss://` for Redis, HTTPS only for the web app (which also enables the `__Host-` session cookie).

## Web (Vercel)

- Vercel's Git integration builds every PR (preview) and `main` (production). All API routes use the Node runtime
  (`export const runtime = 'nodejs'`) because they use Prisma.
- Root directory `apps/web`, install `pnpm install --frozen-lockfile`. The build uses `transpilePackages`, so no
  separate package build step is needed.
- Migrations are **not** run by Vercel. They run from the worker deploy (below) and must be backward compatible
  with the web version that is live (expand/contract), so the order of web and worker deploys does not matter.

## Worker (EC2)

1. `worker-image` builds `apps/worker/Dockerfile` on every push to `main` and tag, pushes
   `ghcr.io/<repo>/worker` with provenance and SBOM attestations, and signs the digest with keyless cosign.
2. `deploy-worker` (manual, per GitHub Environment) assumes an AWS role through OIDC and sends an SSM command to the
   instance tagged `vars.WORKER_INSTANCE_TAG`.
3. On the host, `deploy/ec2/deploy.sh` verifies the cosign signature, renders env files from SSM, runs migrations
   (Prisma, Mastra storage, reference-data seed), restarts the worker and waits for the container health check.
   If the new worker is not healthy within ~90s it rolls back to the previous digest and the workflow fails.

The health check passes while the worker's heartbeat file is under 30s old; the worker writes it only after Postgres
and Redis both answer.

### Host prerequisites

Docker with the compose plugin, the AWS CLI, cosign, the SSM agent, and an instance role allowed to read
`/pipeline/<env>/*` parameters and write CloudWatch logs. No inbound ports are needed.

## Supply chain

`security` runs gitleaks (full history), `pnpm audit --prod`, OSV-Scanner against the lockfile, CodeQL
(`security-extended`) and produces a CycloneDX SBOM artifact, on every PR and weekly. Reviewed OSV exceptions live
in `osv-scanner.toml` with an expiry date. Dependabot groups related packages; `ci` enforces the lockfile with
`--frozen-lockfile`.
