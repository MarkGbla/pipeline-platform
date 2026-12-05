# Indicator 6: Mechanism for extracting data

**Requirement for Pipeline (PRD §12):** Export non-personal data in documented machine-readable formats; personal-data export separately and authorized.
**Owner:** lead maintainer (see GOVERNANCE.md) · **Next review:** before release (P4.8)

## Checks
- JSON/CSV export endpoints with schemas
- Export tests
- Access-control checks

## Implementation and evidence

| Data | Who | Endpoint | Formats | Schema |
| --- | --- | --- | --- | --- |
| Public projects | anyone | `GET /api/v1/public/datasets/projects` | JSON, CSV (`?format=csv`) | `GET /api/v1/public/datasets/schemas/projects` |
| Public assessments (indicator level) | anyone | `GET /api/v1/public/datasets/assessments` | JSON, CSV | `…/schemas/assessments` |
| Open tasks | anyone | `GET /api/v1/public/datasets/tasks` | JSON, CSV | `…/schemas/tasks` |
| SDG list | anyone | `GET /api/v1/sdgs` | JSON | `packages/contracts` |
| A whole project, private data included | the project owner | `GET /api/v1/projects/:id/export` (also "Download project data" on the project page) | JSON | `pipeline-project/1` (Prisma models in `packages/db/prisma/schema.prisma`) |
| A project's showcase images | the project team | listed in the project export (`showcase.media[].url`), each served by `GET /api/v1/projects/:id/media/:mediaId` | WebP | `showcase` block of `pipeline-project/1` |
| A person's own data | that person | `GET /api/v1/me/export` (Account → Your data) | JSON | `pipeline-personal-data/1` |
| A whole instance | the operator | `pg_dump` (see `docs/operations/runbooks.md` → Backups and migration) | PostgreSQL dump | the migrations |

- Dataset schemas are generated from the Zod row schemas (`packages/contracts/src/datasets.ts`), so they can't drift
  from the code. Responses link to their schema with `Link: <…>; rel="describedby"`.
- Datasets use the same whitelisted projection as the public pages: nothing becomes exportable unless it is already
  public. CSV cells that start with `= + - @` are prefixed so spreadsheets don't execute them.
- Tests: `packages/domain/test/portability.test.ts` (only public rows; rows match the published schemas; CSV safety;
  owner-only project export without emails), `packages/domain/test/privacy.test.ts` (personal export without secrets),
  `apps/web/e2e/smoke.spec.ts` (datasets and schemas served publicly).

## Outstanding risks and gaps
- Open-data licence for the datasets (proposed CC BY 4.0) 👤 owner to confirm
- The legacy XML format isn't offered; JSON and CSV cover the same data
