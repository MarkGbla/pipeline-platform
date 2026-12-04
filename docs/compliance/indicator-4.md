# Indicator 4: Platform independence

**Requirement for Pipeline (PRD §12):** No mandatory proprietary host, identity provider, model vendor or storage API.
**Owner:** lead maintainer (see GOVERNANCE.md) · **Next review:** 2027-01-15 (end of Phase 1)

## Checks
- Compose install with no cloud credentials
- Adapter contract tests
- Provider-independent sign-in

## Implementation and evidence
- `docker-compose.yml` (Postgres, Redis, RustFS, Mailpit, mock AI)
- Email: SMTP adapter (`packages/integrations/src/email/smtp.ts`)
- Storage: any S3 API (`storage/s3.ts`)
- AI: OpenAI-compatible adapter for Ollama/vLLM (`ai/models.ts`)
- Sign-in: email magic link (`apps/web/src/server/auth.ts`)
- Contract tests: `packages/integrations/test/`
- ADR 0005 provider adapters

## Outstanding risks and gaps
- Generic OIDC provider (e.g. Keycloak) documented but not yet wired
- Vercel-specific features avoided; verify a non-Vercel web deploy (Docker image exists)
