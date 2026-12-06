# GitHub App setup

Pipeline reads project repositories through a GitHub App. It never stores a user's GitHub token: the OAuth code from
the install redirect is used once to check which repositories the installing user can access, then discarded.

## Register the App (github.com → Settings → Developer settings → GitHub Apps → New)

| Setting | Value |
| --- | --- |
| Homepage URL | `https://<app-host>` |
| Callback URL | `https://<app-host>/github/setup` |
| Request user authorization (OAuth) during installation | ticked. GitHub then greys out the Setup URL and sends the installer to the Callback URL instead |
| Webhook URL | `https://<app-host>/api/webhooks/github` |
| Webhook secret | random 32+ bytes → `GITHUB_WEBHOOK_SECRET` |
| Where can it be installed | Any account |

**Repository permissions:** Contents (read), Metadata (read, added automatically), Issues (read & write), Pull
requests (read). GitHub refuses the Pull request event without the Pull requests permission. Issues is used only to publish
roadmap tasks, and only for projects whose owner turned on "Publish tasks as GitHub issues" (recorded with who and
when). Adding the permission to an existing app makes GitHub ask each installer to accept it; until they do, publishing
is blocked and the task history says why.

**Subscribe to events:** Installation target, Push, Repository, Issues, Pull request. (`installation` and
`installation_repositories` are always delivered.) Issue and pull request events only add hints to linked tasks
(issue closed, PR merged); they never mark a rule met.

## Environment

| Variable | From |
| --- | --- |
| `GITHUB_APP_ID` | App ID |
| `GITHUB_APP_SLUG` | the `<slug>` in `https://github.com/apps/<slug>` |
| `GITHUB_APP_PRIVATE_KEY` | generated private key (PEM, `\n` for line breaks) |
| `GITHUB_APP_CLIENT_ID` / `GITHUB_APP_CLIENT_SECRET` | the App's OAuth client credentials |
| `GITHUB_WEBHOOK_SECRET` | as above |

## Step by step (local development)

Each developer registers their own App, because the webhook URL points at their own tunnel. The worker reads only the
root `.env` (the web app reads `apps/web/.env.local`), so put every value in the root `.env` and in
`apps/web/.env.local`.

1. **Tunnel.** GitHub must reach your machine to deliver webhooks. Run `ngrok http 3000` (better: claim the free static
   domain in the ngrok dashboard and run `ngrok http --url=<domain> 3000`, so the address never changes). Put the host,
   without `https://`, in `EXTRA_HOSTS` and restart `pnpm dev`. The tunnel is for webhooks only: on the free plan ngrok
   puts a warning page in front of browsers, so browser redirects must not go through it. Without a tunnel, installing
   and syncing still work; untick webhook **Active** in step 3 and you only lose push updates.
2. **Webhook secret.** `openssl rand -hex 32`; save it as `GITHUB_WEBHOOK_SECRET`.
3. **Register.** Open https://github.com/settings/apps/new and fill in the table above with `http://localhost:3000`
   as `<app-host>` for the Homepage and Callback URLs, and `https://<tunnel-host>` for the Webhook URL. Tick
   **Redirect on update** too, so changing an existing installation also returns to `/github/setup`. The App name
   must be unique across GitHub (e.g. `Pipeline Dev <you>`).
   Paste the webhook secret, set the permissions and events above, choose **Any account**, then
   **Create GitHub App**. If GitHub rejects the form, it resets the webhook secret, **Active**, **Any account** and
   some events: set them again before resubmitting.
4. **IDs.** From the App's **General** page: App ID → `GITHUB_APP_ID`, Client ID → `GITHUB_APP_CLIENT_ID`, and the
   slug at the end of the page URL (`/settings/apps/<slug>`) → `GITHUB_APP_SLUG`.
5. **Client secret.** **Credentials → Client secrets → Generate**. Copy it at once (GitHub shows it only once) into
   `GITHUB_APP_CLIENT_SECRET`.
6. **Private key.** **Credentials → Key pairs → New key** downloads a `.pem`. The App cannot be installed until one
   exists. Turn it into one line and save it in double quotes:

   ```sh
   awk 'NF {printf "%s\\n", $0}' ~/Downloads/<slug>.*.private-key.pem
   # → GITHUB_APP_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\n...\n-----END RSA PRIVATE KEY-----\n"
   ```

   Then delete the downloaded file; you can always generate a new key.
7. **Restart and test.** Restart `pnpm dev`, open a project on `http://localhost:3000`, click **Connect GitHub**, install the App on a repository
   and confirm you land back on `/github/setup` with your repositories listed. Push to a linked repository and check
   **Advanced → Recent Deliveries** in the App settings shows a `202`.

**When the tunnel address changes**, update the Webhook URL in the App's **General** page and `EXTRA_HOSTS`. If an
install ended on a blank page before the URLs were right, uninstall the App (github.com/settings/installations) and
connect again: the half-finished install is never linked to the project. A `401` in Recent Deliveries means the App's webhook secret and `GITHUB_WEBHOOK_SECRET` differ.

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
