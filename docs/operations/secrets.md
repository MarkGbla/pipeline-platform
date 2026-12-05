# Secrets runbook

Secrets never go in the repository, in queue payloads (jobs carry only ids), in logs, or in AI prompts.
`.env.example` lists every variable; local stand-ins (Mailpit, RustFS, the mock model) need no real secrets.

## Where each secret lives

| Secret | Web (Vercel encrypted env) | Worker (SSM `/pipeline/<env>/worker/`) | Migrations (SSM `/pipeline/<env>/migrate/`) |
| --- | --- | --- | --- |
| `DATABASE_URL` (app role, DML only) | ✓ | ✓ | |
| `MIGRATE_DATABASE_URL` (migrator role) | | | ✓ |
| `REDIS_URL` | ✓ | ✓ | |
| `AUTH_SECRET` | ✓ | | |
| `ENCRYPTION_KEY` (TOTP secrets at rest) | ✓ | | |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | ✓ | | |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_EMAIL_API_TOKEN` | ✓ (magic links) | ✓ | |
| `S3_*` (R2 access key, scoped to one bucket) | ✓ | ✓ | |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` | | ✓ | |
| `ANTHROPIC_API_KEY` | | ✓ | |

Store SSM values as `SecureString` (KMS). GitHub Actions holds only `AWS_DEPLOY_ROLE_ARN` per environment; it uses
OIDC, so there are no long-lived AWS keys in GitHub.

## Rotation

Rotate on a schedule (every 90 days for API tokens, yearly for `AUTH_SECRET`), and immediately when a person with
access leaves or a leak is suspected. gitleaks runs on every PR and weekly over the full history.

| Secret | How to rotate without downtime |
| --- | --- |
| Database passwords | `ALTER ROLE pipeline_app PASSWORD '…'`, update Vercel + SSM, redeploy web and worker. Postgres keeps existing connections, so update both stores before changing the role if you want no gap; or create the new password via a second login role and switch. |
| `REDIS_URL` | Upstash/ElastiCache support two passwords or token rotation: add the new one, update stores, redeploy, remove the old one. |
| `AUTH_SECRET` | Put the new value in `AUTH_SECRET_1` (Auth.js signs with it and still accepts the old `AUTH_SECRET`), redeploy, wait a day (pending magic links last 15 minutes), then move the new value into `AUTH_SECRET` and delete `AUTH_SECRET_1`. Database sessions do not depend on the secret, so nobody is signed out. |
| OAuth client secrets | Generate a second secret in the GitHub/Google console, update Vercel, redeploy, delete the old secret. |
| Cloudflare email token, R2 keys, Anthropic key | Create the new token, update stores, redeploy, revoke the old token. Check provider logs for use of the old token afterwards. |
| GitHub App private key | GitHub allows several active keys: generate a new one, update SSM, redeploy the worker, delete the old key. |

After rotating: redeploy (`deploy-worker`, and a Vercel redeploy for web), check the worker health check and a
sign-in, and record the rotation (date, secret, who) in the operations log.

## If a secret leaks

1. Revoke it at the provider first; rotate as above.
2. For `AUTH_SECRET` or OAuth secrets, also revoke all sessions: `DELETE FROM "Session";` as the migrator role
   (everyone signs in again).
3. Remove the secret from git history only after revoking it (history rewrites do not un-leak it).
4. Follow `SECURITY.md` for disclosure if user data may be affected.
