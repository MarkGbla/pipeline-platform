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
- Sign-in: email magic link and any OIDC provider (`AUTH_OIDC_*`, `apps/web/src/server/auth.ts`)
- Contract tests: `packages/integrations/test/`
- ADR 0005 provider adapters
- Self-hosting guide: `docs/operations/self-hosting.md`
- CI boots Compose with no cloud credentials and runs the core journeys: `.github/workflows/selfhost.yml`

## Outstanding risks and gaps
- Vercel-specific features avoided; the Compose job runs the web Docker image
