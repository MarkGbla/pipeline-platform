# Observability and alerts (P4.5)

## Signals

| Source | What | Where |
| --- | --- | --- |
| Structured logs (pino) | every request and job with a correlation id; no bodies, tokens or emails | Vercel logs (web), CloudWatch (worker) |
| Worker heartbeat | file updated every 10s after Postgres and Redis answer | container health check |
| `GET /api/v1/ops/metrics` | queue age and backlog, failed jobs, webhook volume and rejections, AI runs, failures and tokens, DB connections | external monitor with `Authorization: Bearer $OPS_METRICS_TOKEN`; `?format=prometheus` for scrapers |
| Admin → Jobs | outbox backlog, failed jobs (retry/discard), AI usage per project | step-up admin |
| Audit log | security-relevant actions | Admin → Audit |

## Alerts (suggested thresholds; tune after the pilot)

| Alert | Rule | First response |
| --- | --- | --- |
| Queue stuck | `outbox_oldest_age_seconds > 600` for 10 min | runbook: Worker or queue down |
| Failed jobs | `failed_jobs` increases by > 10 in an hour | Admin → Jobs; read the error; retry or discard |
| Webhook rejections | `webhook_rejection_rate > 0.2` with > 20 deliveries/hour | runbook: Webhook failures (secret rotated? attack?) |
| AI budget | `ai_budget_used > 0.8` | runbook: AI provider outage or cost spike |
| AI failures | `ai_failed_runs24h / ai_runs24h > 0.2` | runbook: AI provider outage |
| DB saturation | `db_connection_saturation > 0.8` | runbook: Database saturation |
| Health | worker container unhealthy, or web 5xx rate > 2% for 5 min | runbook: Worker or queue down / roll back |

## Graceful degradation (what keeps working)

| Failure | Behaviour |
| --- | --- |
| AI provider down or disabled (`AI_ENABLED=false`, `AI_DISABLED_AGENTS`) | Deterministic checks, manual admission, manual milestones, manual answers and every human decision keep working; AI features say "unavailable" |
| Worker or Redis down | Web stays up; events wait in the outbox and are published when the worker returns (no loss); assessments and emails are delayed |
| GitHub down or rate limited | Jobs retry with backoff; existing assessments and pages stay; the 6-hourly reconcile catches up missed webhooks |
| Email provider down | Notifications stay in-app; email jobs retry, then appear as failed jobs to retry |
| Postgres down | Everything stops (single source of truth); restore per runbook |
