# ADR-0003: Transactional outbox + BullMQ

**Status:** accepted · 2026-12-04 · implementation in P0.6

Services write an `OutboxEvent` in the same transaction as the business rows. A worker relay publishes unpublished
rows to BullMQ with `jobId = dedupeKey` (`FOR UPDATE SKIP LOCKED`). This gives at-least-once delivery without
dual-write bugs; consumers stay idempotent via dedupe keys and unique constraints. Redis must run with
`maxmemory-policy noeviction` (set in `docker-compose.yml`). Upstash polling cost is measured in P0.6.
