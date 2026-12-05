# Runbooks (P4.5)

Each runbook: **detect → contain → fix → verify → record**. Record incidents per `docs/compliance/privacy/incident-response.md`
when personal data may be involved.

## Worker or queue down
- **Detect:** queue-stuck alert, unhealthy worker container, jobs not progressing.
- **Contain:** nothing is lost; events wait in the outbox.
- **Fix:** on the host `docker compose ps`, `docker compose logs worker --tail 200`; check Redis (`redis-cli ping`) and
  Postgres. Restart the worker; if a deploy caused it, redeploy the previous digest (`deploy/ec2/deploy.sh` rolls back
  automatically when the health check fails).
- **Verify:** `outbox_oldest_age_seconds` returns to ~0; Admin → Jobs shows no new failures.

## Webhook failures
- **Detect:** webhook-rejection or failure alert; GitHub App → Advanced shows failed deliveries.
- **Fix:** rejections after a secret rotation mean the App and `GITHUB_WEBHOOK_SECRET` differ: set them equal
  (`docs/operations/secrets.md`). A rejection spike without a rotation is probably forged traffic: HMAC already drops it;
  add a Vercel firewall rule if volume hurts. Processing failures: read `WebhookDelivery.error`, fix, redeliver from GitHub.
- **Verify:** new deliveries show PROCESSED; the reconcile job fills any gap within 6 hours.

## AI provider outage or cost spike
- **Contain:** `AI_ENABLED=false` (all agents) or `AI_DISABLED_AGENTS=name,…`; restart the worker. Manual paths continue.
- **Fix:** check the provider status page; for cost, Admin → Jobs → AI usage per project to find the source; raise or
  lower `AI_DAILY_TOKEN_BUDGET` deliberately.
- **Verify:** re-enable; `ai_failed_runs24h` stops growing.

## Database saturation or outage
- **Detect:** saturation alert, slow pages, connection errors.
- **Fix:** check long queries (`SELECT pid, now()-query_start, query FROM pg_stat_activity ORDER BY 2 DESC`); cancel
  runaway ones (`pg_cancel_backend`); make sure the web uses the pooled URL (`docs/operations/database.md`); scale the plan.
- **Outage:** follow Backups and restore below.

## Replay dead-letter jobs
Admin → Jobs (step-up) lists jobs whose last attempt failed, with the error. Fix the cause first, then **Retry**
(re-enqueues the same input, audited) or **Discard** with a reason. Events still in the outbox need nothing: the worker
publishes them when it is back.

## Revoke a compromised GitHub App key
GitHub → App settings → Private keys: generate a new key, put it in SSM (`GITHUB_APP_PRIVATE_KEY`), redeploy the worker,
then **delete the compromised key** (this revokes it at once). If the webhook secret may be exposed too, rotate
`GITHUB_WEBHOOK_SECRET` in the App and SSM together. Check the audit log and the App's advanced delivery log for misuse.

## Secret leak
Follow `docs/operations/secrets.md` → "If a secret leaks", then the incident procedure.

## Deploy
Web: merge to `main` (Vercel). Worker: the `deploy-worker` workflow (`docs/operations/deployment.md`).

## Bad deploy (web)
Vercel → Deployments → promote the previous production deployment. Migrations are expand/contract, so the previous web
build works against the newer schema.

## Backups and restore
- **Backups:** the managed Postgres host's daily backups with point-in-time recovery (Supabase: enable PITR). Object
  storage: bucket versioning on. Redis holds no unique data (the outbox is in Postgres).
- **Targets (👤 confirm):** RPO ≤ 24 h (≤ 5 min with PITR), RTO ≤ 8 h.
- **Restore:** restore into a **new** database, point `DATABASE_URL`/`MIGRATE_DATABASE_URL` at it, run
  `pnpm --filter @pipeline/db exec prisma migrate deploy` (no-op if current), restart worker and web, check the health
  check and a sign-in.
- **Instance migration / self-host move:** `pg_dump --format=custom --no-owner "$MIGRATE_DATABASE_URL" > pipeline.dump`;
  `pg_restore --no-owner -d "$NEW_URL" pipeline.dump`; then the restore steps above.
- **Restore drill (👤 before release):** restore last night's backup into a scratch database, run the steps, record
  the time taken and any gaps here.

## Load tests
Scripts in `load/` (k6) against **staging** only; each file states its target. Run before release and after big
changes; record results here.

| Date | Script | Result |
| --- | --- | --- |
| 👤 | public.js (50 VUs, p95 < 1 s) | |
| 👤 | webhooks.js (500/min burst) | |
| 👤 | assessments.js (20 concurrent) | |
