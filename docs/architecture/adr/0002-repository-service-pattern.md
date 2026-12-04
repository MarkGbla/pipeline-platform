# ADR-0002: Repository and service pattern

**Status:** accepted (user directive) · 2026-12-04

All database access goes through repositories in `packages/db`; all business logic lives in services in
`packages/domain`; entry points only parse, call one service method and map results. The legacy app already
used repo → service → validator, so contributors know the model. Rules and enforcement: `docs/architecture/layers.md`.

Consequence: a little more code per feature, in exchange for authorization and invariants that can't be skipped
by a route handler, and services that unit-test with in-memory fakes.
