# Self-hosting Pipeline (P4.6)

Pipeline runs on any machine with Docker. No Vercel, AWS, Cloudflare, Supabase, Upstash, Google or Anthropic account
is needed: every provider sits behind an adapter with an open alternative. CI proves this on every change to the
stack (`.github/workflows/selfhost.yml`): on every change it boots Compose on a clean runner with no cloud credentials
and runs the core journeys (magic-link sign-in, registration through worker screening to admission and public
listing, task requests, application export) and the accessibility suite against it.

## What runs

| Service | Image | Replaces |
| --- | --- | --- |
| `postgres` | PostgreSQL 18 | Supabase |
| `redis` | Redis 8 (`noeviction`, AOF) | Upstash |
| `s3` | RustFS (Apache-2.0, S3 API; MinIO or Garage work too) | Cloudflare R2 / AWS S3 |
| `mailpit` | Mailpit (dev); use your SMTP server in production | Cloudflare Email |
| `migrate` | worker image, runs migrations + reference data, then exits | the EC2 deploy script |
| `web` | `apps/web/Dockerfile` (Next.js standalone) | Vercel |
| `worker` | `apps/worker/Dockerfile` (BullMQ, health-checked) | EC2 |
| model | mock by default; Ollama, vLLM or any OpenAI-compatible endpoint | Anthropic |

## Quick start (evaluation)

```sh
git clone <this repository> && cd pipeline
docker compose --profile app up -d --build
open http://localhost:3000          # sign in with the email link: read it at http://localhost:8025
```

Make yourself an admin: `docker compose --profile app run --rm migrate pnpm db:seed:admin you@example.org` (the
`migrate` service has pnpm and the migrator credentials; the web image doesn't), then enrol TOTP on **Account** (admin
actions need step-up).

## Production checklist

1. **Secrets:** set `AUTH_SECRET` and `ENCRYPTION_KEY` (`openssl rand -base64 32` each), real database passwords
   (edit `docker/postgres/init.sql` or use a managed Postgres with the two roles from `docs/operations/database.md`).
   Never reuse the Compose defaults.
2. **HTTPS:** put a reverse proxy (Caddy, Traefik, nginx) in front of `web:3000` and set `APP_URL=https://your.host`.
   Optionally serve admin on its own host: `ADMIN_HOST=admin.your.host` (see `docs/operations/deployment.md`).
   Secure cookies, HSTS and `upgrade-insecure-requests` switch on automatically for https.
3. **Email:** `SMTP_URL=smtps://user:pass@smtp.your.host:465` and `EMAIL_FROM`.
4. **Storage:** `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE=true` for
   RustFS/MinIO/Garage. Turn on bucket versioning.
5. **Model:** keep `AI_PROVIDER=mock` to run without AI (every human path works), or point at your own model:
   ```sh
   AI_PROVIDER=openai-compatible
   OPENAI_COMPATIBLE_BASE_URL=http://ollama:11434/v1
   AI_REASONING_MODEL=qwen3:32b   # any instruction model that follows JSON schemas well
   AI_FAST_MODEL=qwen3:8b
   ```
   With a local model no project data leaves your infrastructure (`docs/compliance/privacy/ai-data-policy.md`).
6. **Sign-in:** the email magic link always works. Optional providers turn on when their id is set:
   - Your own identity provider (Keycloak, Authentik, Zitadel, any OIDC): `AUTH_OIDC_ISSUER`, `AUTH_OIDC_ID`,
     `AUTH_OIDC_SECRET`, `AUTH_OIDC_NAME` (button label). Redirect URI: `https://your.host/api/auth/callback/oidc`.
   - GitHub or Google: `AUTH_GITHUB_ID/SECRET`, `AUTH_GOOGLE_ID/SECRET`.
   Accounts are never linked automatically by email (tested).
7. **GitHub App for your org:** register your own App (`docs/operations/github-app.md`) with webhook URL
   `https://your.host/api/webhooks/github`, then set the `GITHUB_APP_*` and `GITHUB_WEBHOOK_SECRET` values.
8. **Backups and monitoring:** `docs/operations/runbooks.md` (pg_dump / restore, drills) and
   `docs/operations/observability.md` (`OPS_METRICS_TOKEN` for the metrics endpoint).
9. **Privacy:** you are the controller for your instance. Copy `docs/compliance/privacy/processing-register.md`, replace
   the processors with your own, and publish your privacy contact.

## Upgrades

`git pull && docker compose --profile app up -d --build`. `migrate` runs first; migrations are expand/contract, so a
rollback to the previous image works against the newer schema. Back up before upgrading.

## Adapters and their tests

Every adapter has a contract test that runs in CI (`pnpm test` in `ci.yml`, against real containers via Testcontainers):

| Port | Adapters | Test |
| --- | --- | --- |
| Email | SMTP, Cloudflare REST, fake | `packages/integrations/test/email.contract.test.ts` |
| Storage | any S3 API (RustFS in tests) | `packages/integrations/test/storage.contract.test.ts` |
| GitHub | REST/App, fake | `packages/integrations/test/github.contract.test.ts` |
| AI | Anthropic, OpenAI-compatible, mock | `packages/integrations/test/ai.contract.test.ts` (real SDKs against a local fake API); `packages/agents/test/` red-team suite |
| Queue | BullMQ on any Redis 6.2+ | `packages/integrations/test/queue.contract.test.ts` (dedupe, retry, eviction guard) |
