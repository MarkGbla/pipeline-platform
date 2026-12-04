# Indicator 2: Use of approved open licenses

**Requirement for Pipeline (PRD §12):** OSI-approved license with owner approval; inventory third-party dependencies and licenses.
**Owner:** lead maintainer (see GOVERNANCE.md) · **Next review:** 2027-01-15 (end of Phase 1)

## Checks
- LICENSE at repo root
- CycloneDX SBOM per PR
- Dependency license review
- Third-party notices

## Implementation and evidence
- SBOM: `.github/workflows/security.yml` (artifact `sbom`)
- DPG standard text attributed separately: `packages/dpg-standard/ATTRIBUTION.md`

## Outstanding risks and gaps
- **LICENSE missing until decision D-01**
- No automated license-compatibility check yet
