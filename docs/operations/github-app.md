# GitHub App setup

Pipeline reads project repositories through a GitHub App. It never stores a user's GitHub token: the OAuth code from
the install redirect is used once to check which repositories the installing user can access, then discarded.

## Register the App (github.com → Settings → Developer settings → GitHub Apps → New)

| Setting | Value |
| --- | --- |
| Homepage URL | `https://<app-host>` |
| Setup URL | `https://<app-host>/github/setup` (tick **Request user authorization (OAuth) during installation**) |
| Webhook URL | `https://<app-host>/api/webhooks/github` |
| Webhook secret | random 32+ bytes → `GITHUB_WEBHOOK_SECRET` |
| Where can it be installed | Any account |

**Repository permissions (read-only):** Contents, Metadata. Nothing else; Phase 2 issue creation will add Issues
(read & write) behind an owner opt-in.

**Subscribe to events:** Installation target, Push, Repository. (`installation` and `installation_repositories` are
always delivered.)

## Environment

| Variable | From |
| --- | --- |
| `GITHUB_APP_ID` | App ID |
| `GITHUB_APP_SLUG` | the `<slug>` in `https://github.com/apps/<slug>` |
| `GITHUB_APP_PRIVATE_KEY` | generated private key (PEM, `\n` for line breaks) |
| `GITHUB_APP_CLIENT_ID` / `GITHUB_APP_CLIENT_SECRET` | the App's OAuth client credentials |
| `GITHUB_WEBHOOK_SECRET` | as above |

## Flow

1. Owner: `GET /api/v1/projects/:id/github/install` → redirect to GitHub (signed `state`, 10 min).
2. GitHub redirects to the Setup URL with `installation_id`, `code`, `state`; the page posts them to
   `POST /api/v1/github/install/complete`, which returns the repositories the user can access and a link token (30 min).
3. Owner picks repositories: `POST /api/v1/projects/:id/repositories`. Each gets an initial bounded sync.

Webhooks are verified (HMAC-SHA256), deduplicated by `X-GitHub-Delivery`, answered with 202 and processed by the worker.
Removed access, suspended or deleted installations mark repositories unhealthy; unhealthy repositories are never
scanned. The worker reconciles every 6 hours to catch missed webhooks and resyncs repositories older than a day.

Ingestion is bounded: at most 300 files listed, 60 files downloaded, 64 KiB per file, 2 MiB per sync. Secrets
(`.env`, keys, certificates), vendored, generated and binary files are never read.
