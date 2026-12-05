# Local setup

Run Pipeline on your machine: the apps run with **pnpm**, and only the third-party services (Postgres, Redis, S3,
Mailpit) run in **Docker**. No cloud accounts are needed.

> Want everything in containers instead? `docker compose --profile app up --build` (see
> [`docs/operations/self-hosting.md`](../operations/self-hosting.md)).

## Prerequisites (once per machine)

| Tool | Version | Install |
| --- | --- | --- |
| Node.js | 26 (`.nvmrc`) | `nvm install 26 && nvm use 26` |
| pnpm | 12.26.0 (pinned in `package.json`) | `corepack enable` |
| Docker | Docker Desktop or Engine with Compose | must be running |
| OpenSSL | any | for generating secrets (preinstalled on macOS and most Linux) |

## 1. Environment files

All commands run from the repository root. These steps are safe to re-run: they never overwrite an existing `.env`
and only fill in secrets that are empty.

```bash
[ -f .env ] || cp .env.example .env

# Generate secrets only if they're empty
for k in AUTH_SECRET ENCRYPTION_KEY; do
  grep -q "^$k=$" .env && sed -i '' "s#^$k=\$#$k=$(openssl rand -base64 32)#" .env
done

# Optional: admin area on its own subdomain (leave ADMIN_HOST empty to keep admin at /admin)
sed -i '' 's#^ADMIN_HOST=$#ADMIN_HOST=admin.localhost:3000#' .env

# The web app and the db package read their own copies
cp .env apps/web/.env.local
cp .env packages/db/.env
```

> **Linux:** use `sed -i` instead of `sed -i ''`.
>
> **Edit only `.env`.** After changing it, copy it again to `apps/web/.env.local` and `packages/db/.env`.
>
> **Don't set `AUTH_URL`** when `ADMIN_HOST` is set: the app refuses to start. Use `APP_URL` for the main site.

## 2. Start the third-party services

```bash
docker compose up -d --wait postgres redis s3 mailpit
```

| Service | Port | What for |
| --- | --- | --- |
| Postgres 18 | 5432 | the database (roles `pipeline_app` and `pipeline_migrator` are created on first start) |
| Redis 8 | 6379 | job queue for the worker |
| RustFS (S3) | 9000, console 9001 | object storage for project showcase images |
| Mailpit | 1025 SMTP, 8025 web inbox | catches every email the app sends |

Create the storage bucket once (safe to re-run):

```bash
pnpm --filter @pipeline/integrations storage:init
```

> If another Postgres or Redis already uses port 5432 or 6379, stop it first:
> `docker ps --format '{{.Names}} {{.Ports}}' | grep -E '5432|6379'`

## 3. Install, migrate and seed

```bash
pnpm install
pnpm db:migrate                       # applies new migrations; never resets data
pnpm db:seed                          # reference data (SDGs); safe to re-run
pnpm db:seed:admin you@example.org    # make yourself an admin
```

`db:seed:admin` options:

```bash
pnpm db:seed:admin mod@example.org --role MODERATOR --reason "Community moderation"
pnpm db:seed:admin old@example.org --revoke --reason "Left the team"
```

Every grant and revocation is recorded in the `PlatformAdmin` table and the audit log.

## 4. Run

```bash
pnpm dev        # web on http://localhost:3000 + worker in watch mode
```

| What | Where |
| --- | --- |
| Main site | http://localhost:3000 |
| Admin site (with `ADMIN_HOST`) | http://admin.localhost:3000 (separate sign-in) |
| Admin without `ADMIN_HOST` | http://localhost:3000/admin |
| Email inbox (sign-in links) | http://localhost:8025 |

**Signing in:** enter any email address on the sign-in page and open the link from Mailpit. No real email is sent.

**As an admin:** sign in on the admin site with the email you granted, then enrol your authenticator code on
**Account**. Admin pages ask for a fresh code every 10 minutes.

**Testing two roles at once** (for example an owner and a funder): use a second browser profile or a private window.

### Testing from a phone or another machine (ngrok)

The app only answers on the host in `APP_URL` (sign-in emails can't be pointed at another domain), so a tunnel
address needs to become `APP_URL` while you test:

1. `ngrok http 3000` and copy the `https://….ngrok-free.app` address.
2. In `apps/web/.env.local`, set `APP_URL` to that address and comment out `ADMIN_HOST` (admin is then at `/admin`).
3. Restart `pnpm dev`. `http://localhost:3000` answers 421 until you put `APP_URL` back.

Email sign-in works through the tunnel. GitHub and Google sign-in only work if the tunnel's callback URL is added
to those OAuth apps.

## AI

The default `AI_PROVIDER=mock` is an offline model: AI features return canned or "unavailable" answers, and every
human path works normally. For real output, set one of these in `.env` (then copy it again):

```bash
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=...

# or a local model, nothing leaves your machine
AI_PROVIDER=openai-compatible
OPENAI_COMPATIBLE_BASE_URL=http://localhost:11434/v1   # Ollama
AI_REASONING_MODEL=qwen3:32b
AI_FAST_MODEL=qwen3:8b
```

## Tests

```bash
pnpm typecheck && pnpm lint
pnpm test       # unit + integration; starts its own throwaway containers (Docker must be running)
```

Browser tests run against a production build on port 3100:

```bash
pnpm --filter @pipeline/web build
pnpm --filter @pipeline/db e2e:fixture "$PWD/apps/web/e2e/.fixture.json"
cd apps/web && APP_URL=http://localhost:3100 ADMIN_HOST= npx playwright test
```

> Recreate the fixture before each run: its admin session is only elevated for an hour.
>
> The worker and email journeys skip locally unless you start the worker (`pnpm --filter @pipeline/worker dev`) and
> add `E2E_FULL_STACK=1 MAILPIT_URL=http://localhost:8025`.

## Stopping and resetting

```bash
docker compose stop        # stop the services, keep the data
docker compose down        # remove the containers, keep the data
docker compose down -v     # ⚠️ also deletes the database and all local data
```

After `down -v`, run steps 2 and 3 again.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `port is already allocated` on `docker compose up` | another container uses 5432/6379/8025: stop it or change the port in `docker-compose.yml` and `.env` |
| Sign-in link opens the wrong port | `APP_URL` in `.env` must match where `pnpm dev` runs (`http://localhost:3000`) |
| `421` / `host.unknown` | you opened the app on a host other than `APP_URL` or `ADMIN_HOST` (e.g. `127.0.0.1` instead of `localhost`) |
| Admin page shows "not found" | the account isn't an admin: `pnpm db:seed:admin <email>`, then sign in again |
| Admin page asks for a code | enrol your authenticator on **Account** (once), then enter the current code |
| `ADMIN_HOST is set: ... remove AUTH_URL` | delete the `AUTH_URL` line from `.env` and its copies |
| `DATABASE_URL is not set` from a db command | `cp .env packages/db/.env` |
