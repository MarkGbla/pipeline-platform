# Indicator 6: Mechanism for extracting data

**Requirement for Pipeline (PRD §12):** Export non-personal data in documented machine-readable formats; personal-data export separately and authorized.
**Owner:** lead maintainer (see GOVERNANCE.md) · **Next review:** 2027-01-15 (end of Phase 1)

## Checks
- JSON/CSV export endpoints with schemas
- Export tests
- Access-control checks

## Implementation and evidence
- `GET /api/v1/sdgs` (JSON, Zod schema in `packages/contracts`)

## Outstanding risks and gaps
- Project/assessment exports ⏳ P2 (reuse legacy JSON/CSV/XML formats)
- Personal-data export ⏳ P4
