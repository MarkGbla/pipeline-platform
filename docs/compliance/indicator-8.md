# Indicator 8: Standards and best practices

**Requirement for Pipeline (PRD §12):** Open standards, accessibility and secure development practices.
**Owner:** lead maintainer (see GOVERNANCE.md) · **Next review:** 2027-01-15 (end of Phase 1)

## Checks
- CI tests
- Accessibility checks
- API schemas
- Threat model
- Dependency and vulnerability scans

## Implementation and evidence
- `.github/workflows/ci.yml`, `security.yml`
- `docs/architecture/threat-model.md`
- Open standards in use: OAuth 2.0 / OIDC, HTTP + JSON, S3 API, SMTP, SPDX/CycloneDX, Sigstore

## Outstanding risks and gaps
- Accessibility checks (axe in Playwright) ⏳ with P0.2 e2e
- OpenAPI schemas ⏳ P1
