# ADR-0005: Provider adapters behind ports

**Status:** accepted · 2026-12-04 · implementation in P0.7

Email, AI, storage and GitHub are reached only through interfaces declared in `packages/domain/ports` and
implemented in `packages/integrations`. Each port has a vendor-neutral implementation (SMTP, OpenAI-compatible
endpoint, S3 API, e.g. RustFS or Garage) so a self-hoster needs no commercial account (DPG indicator 4).
