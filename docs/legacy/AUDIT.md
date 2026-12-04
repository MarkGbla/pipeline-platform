# Legacy codebase audit (P0.1)

- **Legacy repo:** `christex-foundation/pipeline`, branch `main`, commit `d4046345185c49dae5c0bf1cd868bfacf6ea6585` (2026-05-08, "Merge pull request #470").
- **Evaluator repo:** `christex-foundation/dpg-evaluator` (public), commit `d070177387394d8c1f4927a170f93182e453a28a`.
- **Method:** shallow read-only clone. Nothing was run or installed. No live database was queried.
- **Path convention:** `legacy:` = pipeline repo root, `evaluator:` = dpg-evaluator repo root.

## 1. Summary

- SvelteKit 2 + Svelte 4, JavaScript with `//@ts-check`, Supabase (Postgres, Auth with email + password, Storage). Layering is `src/lib/server/{repo,service,validator,providers}`.
- The core loop works: create, edit and publish a project, explore, project page, bookmarks ("follow"), updates, comments, contributions, exports (JSON/CSV/XML) and account deletion.
- DPG evaluation is **not automated**. The app inserts rows into `evaluation_queue`, but no code in either repo picks up `pending` rows. `dpg-evaluator` is an operator-run Claude Code skill plus Python CLI. It writes `projects."dpgStatus"` through PostgREST with the service key.
- **Biggest security issue:** the per-request Supabase client is built with the **service-role key** (`legacy:src/lib/server/providers/authProvider.js:98`). The API auth hook exists but is **not wired in** (`legacy:src/hooks.server.js:94`). So any request without a session runs with service-role rights, and many routes have no owner check.
- The GitHub webhook has no HMAC check and no delivery dedup. Money is `double precision`. `bank_acct` and `wallet_address` are stored and **returned by a public GET endpoint**.
- RLS is enabled on only 3 of the 14 tables in the repo SQL. Repo SQL has drifted from the live DB (see §3).
- MIT license, "Copyright (c) 2024 Christex Foundation". `dpg-evaluator` has **no LICENSE file**, although its README links to one.
- Reusable inputs: the 17-SDG seed list, DPG criteria text, export field rules, 8 Playwright specs, and 4 legal pages (all need legal review).

## 2. Feature inventory

Status is based on the code I read. `docs/PRODUCT_STATUS.md` is partly stale: it says "Manual evaluation trigger from UI: Missing", but a trigger exists (`legacy:src/lib/dpgStatus.svelte:62` calls `POST /api/projects/[id]/evaluate`).

| Feature | Legacy location | Status | Rebuild phase |
|---|---|---|---|
| Sign up / sign in (email + password) | `legacy:src/routes/(auth)/*`, `legacy:src/routes/api/signIn`, `api/signUp`, `legacy:src/lib/server/service/authUserService.js` | working (no email verification, see §6) | P1.1 |
| Forgot password | `legacy:src/routes/(auth)/sign-in/+page.svelte:86` (`href="#forgot-password"`) | stub | P1.1 |
| Logout, account deletion | `legacy:src/routes/logout`, `legacy:src/routes/profile/settings/+page.server.js`, `authUserService.js:65` | working | P1.1 / P4.3 |
| Profile view, edit, activity, contributed, following | `legacy:src/routes/profile/**`, `api/profile/*`, `service/profileService.js`, `service/activityService.js` | working | P2.4 / P1.11 |
| Project create / edit / publish | `legacy:src/routes/project/create`, `project/[id]/edit`, `api/projects/store`, `api/projects/[id]`, `service/projectService.js` | working (no owner check on edit, see §6) | P1.4 |
| Explore, search, filter by SDG, top projects | `legacy:src/routes/explore`, `api/projects`, `api/projects/top`, `api/projects/projectByCategory`, `api/categories` | working | P1.11 |
| Project detail page | `legacy:src/routes/project/[id]/*`, `api/projects/singleProject/[id]` | working | P1.11 |
| Bookmarks ("follow") | `api/projects/singleProject/[id]/bookmark`, `api/projects/user/bookmarks`, `repo/bookmarkRepo.js` | working | P1.11 |
| Project updates + update comments | `api/projects/singleProject/[id]/projectUpdates/**`, `service/projectUpdatesService.js`, `service/projectUpdateCommentService.js` | working (no membership check) | P2.10 |
| Project comments (soft delete column) | `api/projects/[id]/comments`, `service/projectCommentService.js`, `db/migrations/003_project_comment.sql` | partial (GET/POST only, no delete or moderation) | P2.9 |
| Contributions ("resources") | `legacy:src/routes/project/[id]/contribute`, `api/projects/[id]/contribute`, `repo/projectContributionsRepo.js` | working | P2.5 |
| Project members | `api/projects/singleProject/[id]/projectMembers`, `repo/memberRepo.js` | partial (read only, no invite flow) | P1.3 |
| Image upload | `api/file-upload`, `service/imageUploadService.js`, `providers/storageProvider.js` | working (no auth check, see §6) | P0.7 |
| GitHub identity link | `legacy:src/routes/auth/github/{callback,relink}`, `api/github/connection`, `service/githubConnectionService.js` | working (scope `read:user` only) | P1.6 |
| GitHub issues / PRs (create, update, merge, list) | `api/github/{issues,pulls}/**`, `service/githubApiService.js`, `legacy:src/lib/GitHubManager.svelte` | stub: the component is never imported, and the `read:user` scope cannot write | P2.3 |
| GitHub webhook (merged PR → update + evaluation request) | `api/github/webhook/+server.js`, `service/githubWebhookService.js` | partial (insecure, see §6) | P1.6 / P2.1 |
| Evaluation request + history | `api/projects/[id]/evaluate`, `api/projects/[id]/evaluations`, `service/evaluationQueueService.js`, `db/migrations/001_evaluation_queue.sql` | partial: queues rows, nothing consumes them | P1.9 |
| DPG status display, readiness score, SVG badge | `legacy:src/lib/{dpgStatus,DPGReadiness,DPGRating}.svelte`, `api/projects/[id]/badge.svg`, `projectService.js:46` | working (reads `dpgStatus` JSONB) | P1.9 / P1.11 |
| Data exports | `service/exportService.js`, `api/{projects,contributions,updates,categories,profile}/export`, `api/projects/[id]/export` | working | P4.4 / P3.8 |
| Legal pages, compliance page, DPG resources | `legacy:src/routes/(legal)/*`, `legacy:src/routes/compliance`, `legacy:src/routes/resources/*` | working (static) | P0.10 |
| Funding goal / current funding | `projects.funding_goal`, `current_funding` | partial (display only, no payments) | P3.2 |

## 3. Database schema

Sources: `legacy:db/schema/schema.sql`, `legacy:db/schema/github_connections.sql`, `legacy:db/schema/storage_policies.sql`, `legacy:db/schema/add_on_delete_constraints.sql`, `legacy:db/migrations/001–003`. There is no generated Supabase types file. `002_add_missing_columns.sql` says outright that the repo SQL was behind the live DB.

| Table | Notable columns | RLS in repo SQL |
|---|---|---|
| `projects` | `user_id`→auth.users, `title`, `bio`, `details`, `github_repo`, `funding_goal`/`current_funding` **double precision**, `status`, `country`, `email`, socials, **`bank_acct`**, **`wallet_address`**, `image`, `banner_image`, `published_at`, `"dpgStatus"` jsonb | no |
| `profile` | `user_id` unique, `name`, `user_type`, `github`, `skills` json, `interests` json[], `points`, `bio`, `country`, `banner`, `discord`, `twitter`, `web` | no |
| `categories` | `title`, `description`, `sdg_id` smallint, `image` (seeded with 17 SDGs) | no |
| `category_project` | `category_id`, `project_id` | no |
| `dpg_status` | `name`, `criteria` (seeded with 9 DPG criteria) | no |
| `project_dpg_status` | `project_id`, `status_id`, `score` numeric, `explanation` | no |
| `evaluation_queue` | `status` (pending/running/completed/failed/cancelled), `trigger` (manual/webhook/auto), `requested_by`, `retry_count`, `result` jsonb, `error`, `report_url`, `report_markdown`. Partial unique index allows one active row per project (`001_evaluation_queue.sql:68`) | yes (`001:85`) |
| `project_members` | `user_id`, `project_id`, `creator_id` | no |
| `project_resource` | `type_resource`, `title`, `link`, `country`, `reason`, `user_id` | no |
| `project_updates` | `title`, `body`, `user_id`, `project_id` | no |
| `project_update_comment` | `update_id`, `project_id`, `user_id`, `body` | no |
| `project_comment` | `body`, `deleted_at` | yes (`003_project_comment.sql:41`) |
| `bookmark_project` | `user_id`, `project_id` | no |
| `github_connections` | `github_user_id`, `github_username`, **`access_token` plaintext**, `scopes` | yes (`003_github_connections.sql:20`) |
| `storage.objects` (`pipeline-images`) | public read; authenticated insert; owner update/delete | yes (`storage_policies.sql`) |

**Schema drift found in code:**
- The webhook inserts `merged_url`, `commits`, `merged_at`, `user`, `code` and other columns into `project_updates` (`legacy:src/lib/server/service/githubWebhookService.js:24-36`). None of these are in `schema.sql:152-162`.
- The evaluator selects `projects.github` and `projects.matchedDPGs` (`evaluator:scripts/supabase_client.py:39`, `evaluator:scripts/evaluate.py:42`). Repo SQL has `github_repo` and no `matchedDPGs`.

**Row counts:** to request from maintainers. No live DB was queried and no PII was copied.

## 4. Integrations

| Integration | Paths | Notes |
|---|---|---|
| Supabase Auth | `legacy:src/lib/server/providers/authProvider.js`, `legacy:src/hooks.server.js` | Email + password. Admin `createUser` with `email_confirm: true`. GitHub used only for identity linking (`linkIdentity`) |
| Supabase Postgres (PostgREST) | `legacy:src/lib/server/repo/*.js`, `legacy:src/lib/server/supabase.js` | Request client uses the **service key**. `supabase.js` also exports an anon client |
| Supabase Storage | `legacy:src/lib/server/providers/storageProvider.js`, `repo/imageUploadRepo.js` | Bucket `pipeline-images`, path `uploads/` |
| GitHub OAuth + REST (Octokit) | `providers/githubProvider.js`, `service/githubApiService.js`, `service/githubConnectionService.js` | User OAuth token stored in plaintext. Scope `read:user` (`legacy:src/routes/auth/github/relink/+server.js:15`) |
| GitHub webhook | `legacy:src/routes/api/github/webhook/+server.js` | Repo-level webhook, not a GitHub App |
| Sentry | `legacy:vite.config.js:2-20`, `@sentry/sveltekit` in `package.json` | Source-map upload only. No `Sentry.init` or `handleError` in `src/` |
| Email | none | No email provider in code. Supabase defaults only |
| AI | none in the app | AI runs only inside the evaluator (Claude Code sub-agent, see §8) |
| Notion | `evaluator:scripts/notion_report.py` | Evaluation reports go to Notion (`NOTION_API_KEY`) |
| DPG registry | `evaluator:scripts/registry_cache.py` | Caches the public DPG registry to find peer projects |
| CI | `legacy:.github/workflows/ci.yml` | Runs on PRs: `npm ci`, prettier, Playwright. No lint, unit tests or type check |

## 5. License and ownership

- `legacy:LICENSE`: MIT License, "Copyright (c) 2024 Christex Foundation". Standard MIT text.
- `docs/DPG_COMPLIANCE_OVERVIEW.md` self-scores **8/9** and fails indicator 9 (no abuse reporting or moderation). It lists `CODE_OF_CONDUCT`, `SECURITY.md`, `GOVERNANCE.md` and `CODEOWNERS` as missing. Confirmed: none of these exist at the repo root.
- `dpg-evaluator`: no LICENSE file in the repo, while `evaluator:README.md` says "Open source. See LICENSE". **Get written confirmation of its license before reusing any text verbatim.**

## 6. Known security gaps (seen in code)

| # | Gap | Evidence |
|---|---|---|
| S1 | Request-scoped Supabase client uses the service-role key. Requests without a session fall back to service-role auth and bypass RLS | `legacy:src/lib/server/providers/authProvider.js:97-100`, `legacy:src/lib/server/config.js:4` |
| S2 | `apiProtection` (auth check plus origin check for `/api/*`) is defined but never added to `sequence(...)`. API routes get no central auth | `legacy:src/hooks.server.js:49-92`, `legacy:src/hooks.server.js:94` |
| S3 | GitHub webhook: no HMAC check of `X-Hub-Signature-256`, no `X-GitHub-Delivery` dedup, no event-type check. It trusts `repository.html_url` from the body and always returns 200. Anyone can forge merged-PR updates and queue evaluations | `legacy:src/routes/api/github/webhook/+server.js:7-15`, `legacy:src/lib/server/service/githubWebhookService.js:10-48` |
| S4 | Money stored as float | `legacy:db/schema/schema.sql:7-8` (`double precision`). Validated as JS number at `legacy:src/lib/server/validator/projectSchema.js:28,63` |
| S5 | Banking and wallet data collected | `legacy:db/schema/schema.sql:20-21`, `legacy:src/lib/server/validator/projectSchema.js:67-68`, `legacy:src/lib/server/repo/projectRepo.js:44-45` |
| S6 | Public GET returns all project columns, including `email`, `bank_acct` and `wallet_address`. Only the export routes strip them | `legacy:src/lib/server/repo/projectRepo.js:137-152` (`select('*, ...')`), served by `legacy:src/routes/api/projects/singleProject/[id]/+server.js:5-12`. Compare `legacy:src/routes/api/projects/export/+server.js:23-26` |
| S7 | Project edit has no owner check. Any signed-in user can update any project, and the update **overwrites `user_id` with the caller** (project takeover) | `legacy:src/routes/api/projects/[id]/+server.js:4-12`, `legacy:src/lib/server/service/projectService.js:200-225` (line 221), `legacy:src/lib/server/repo/projectRepo.js:253-258` |
| S8 | Anyone signed in can post a project update to any project (no member check) | `legacy:src/routes/api/projects/singleProject/[id]/projectUpdates/store/+server.js:4-12` |
| S9 | File upload has no auth or file-type check, and with S1 it runs as service role | `legacy:src/routes/api/file-upload/+server.js:7-33` |
| S10 | Several write routes read `locals.authUser.id` without a null check. They fail with a 500 instead of a 401 (no data leak, but no explicit authz) | `api/projects/[id]/contribute/+server.js:7-16`, `api/projects/store/+server.js:6`, `api/me/+server.js:4-5`, `projectUpdates/[updateId]/comments/store/+server.js:9-18` |
| S11 | GitHub OAuth access tokens stored in plaintext | `legacy:db/schema/schema.sql:194`, `legacy:src/lib/server/service/githubConnectionService.js:29` |
| S12 | Sign-up skips email verification | `legacy:src/lib/server/providers/authProvider.js:37-41` (`email_confirm: true`) |
| S13 | RLS enabled on only 3 tables in repo SQL. Live RLS state unknown (ask maintainers) | `001_evaluation_queue.sql:85`, `003_github_connections.sql:20`, `003_project_comment.sql:41` |
| S14 | Export rate limit is in-memory, per process | `legacy:src/lib/server/service/exportService.js:17-29` |
| S15 | Committed secrets: **none found** (searched for JWT, `sk-`, `ghp_`, `github_pat_`, AKIA patterns). `.env.example` has empty values. The production Supabase project ref is hard-coded in asset URLs (not a secret, but it identifies the prod project) | `legacy:db/schema/schema.sql:230`, `legacy:src/lib/ProjectCategory.svelte:24` |

Positive controls exist: the export routes check owner/team and strip PII (`exportService.js:412-416`, `:532-538`), the evaluate route checks the creator (`api/projects/[id]/evaluate/+server.js:22`), the GitHub API routes check for a session, and a CSP is set in `legacy:svelte.config.js:17`.

## 7. dpg-evaluator review

**How it runs:** `evaluator:scripts/evaluate.py` clones the target repo into a temp dir and prints a long task prompt. A Claude Code sub-agent (`evaluator:SKILL.md`, tools Read/Grep/Glob) then reads `references/criteria/criterion-N-*.md` and writes `results.json`. `evaluator:scripts/supabase_client.py update-dpg-status` PATCHes `projects.dpgStatus` and logs a row to `evaluation_queue`. Credentials come from a local file (`evaluator:SKILL.md:134`). There is no queue polling and no daemon.

**Scoring:** Phase 1 is a feature inventory with file:line evidence, SDG mapping derived from code, and peer overlap against a cached copy of the DPG registry (`criterion-0-registry-analysis.md`). Phase 2 is a binary 0/1 per criterion with evidence, a recommendation and a peer comparison. Indicator 6 is "not required" if no user data is collected. "Qualify" means **7/9 pass** (`evaluator:README.md`), which is looser than the DPG Standard (all indicators). **Do not carry that threshold forward.** It uses the 9 flat criteria. There are no 9a/9b/9c sub-indicators.

**Core rule worth keeping (paraphrased):** "code over claims". A feature that is documented but not implemented counts as a fail, and every finding needs file:line evidence (`evaluate.py:100-106`).

| Evaluator criterion | Heuristic to reuse | Rebuild rule id(s) |
|---|---|---|
| 1 SDG (`criterion-1-sdg.md`) | Derive SDGs from implemented features. Per-SDG keyword/feature lists (payments→1/8, LMS→4, health records→3, etc.). Rate each SDG STRONG or MODERATE | `I1.sdg_selected` (check the declared SDG against derived ones), `I1.sdg_relevance_explained` |
| 2 License (`criterion-2-license.md`) | Look for `LICENSE*`, `LICENCE`, `COPYING*`. Check the declared license is consistent across package manifests. Approved list in `evaluator:references/standards.json` | `I2.license_file_present`, `I2.license_approved`, `I2.dependency_licenses_compatible` |
| 3 Ownership (`criterion-3-ownership.md`) | Copyright line in LICENSE, author/org in manifests, contact info, MAINTAINERS/GOVERNANCE, consistency across files. Fail if only GitHub handles are given | `I3.ownership_evidence` (AI), with `I3.owner_declared` as the attestation |
| 4 Platform (`criterion-4-platform.md`) | List vendor SDKs in manifests. Check whether they sit behind an abstraction layer, and look for container/self-host docs. Rate migration difficulty | `I4.core_dependencies_listed`, `I4.open_alternatives` |
| 5 Docs (`criterion-5-documentation.md`) | Install from scratch, config/env docs, deployment docs, API docs. Check that the docs match the code | `I5.readme_present`, `I5.setup_instructions`, `I5.architecture_docs` |
| 6 Data (`criterion-6-data.md`) | First decide whether user data is collected (user models, ORM). Then look for export endpoints, non-proprietary formats, PII exclusion, bulk export | `I6.export_mechanism` |
| 7 Privacy (`criterion-7-privacy.md`) | Privacy policy present, plus code-level controls: encryption, access control, deletion, consent, security headers, third-party sharing listed | `I7.privacy_policy` (AI), `I7.laws_listed` (attestation) |
| 8 Standards (`criterion-8-standards.md`) | Lint/format config that is actually enforced, tests + CI, secret handling, open standards used | `I8.open_standards`, `I8.best_practices` |
| 9 Do no harm (`criterion-9-safety.md`) | Match safeguards to the app's risk profile. For UGC: moderation, report/flag, review queue, CoC, ToS/AUP. Also PII protection and accessibility | `I9a.pii_protection`, `I9b.moderation_policy`, `I9c.code_of_conduct` (deterministic file check) |

No evaluator heuristic covers `I5.ai_system_card`, `I3.redistribution_rights` or `I9.authorized_attestation`.

**Prompts worth reusing (paraphrased):** each criterion file has the same skeleton: mission, numbered analysis steps, explicit pass and fail bullet lists, and a fixed output block with an evidence section and examples of good and bad. This maps well onto per-rule Mastra prompts with structured output. Also reusable: the `results.json` shape (`evaluate.py:128-172`: `featureInventory[{feature,evidence,maturity}]`, `status[{name,overallScore,explanation,recommendation,peerComparison}]`, `priorityActions`, `timeline`), and the guidance to separate quick wins from long-term changes.

## 8. Reusable inputs

- **SDG seed list:** `legacy:db/schema/schema.sql:223-326` (17 rows: title, description, `sdg_id`). The icon URLs point at the legacy Supabase bucket, so take the official UN icons instead. The DPG criteria seed is at `schema.sql:328-365`.
- **Export formats** (`legacy:src/lib/server/service/exportService.js`). All formats take `?format=json|csv|xml`, use filename `pipeline-<kind>-export-YYYY-MM-DD.<ext>`, and set `Cache-Control: no-store`.
  - Public lists (projects, contributions, updates, categories), paginated by `page`/`limit` (default 100, max 1000), with `X-Pagination-*` headers. JSON shape: `{exported_at, pagination{page,limit,has_more}, <items>}`.
    - Projects: all `projects` columns **minus** `bank_acct`, `wallet_address`, `email` (`api/projects/export/+server.js:23-26`).
    - Contributions: all `project_resource` columns minus `user_id`, `email`.
    - Updates: all `project_updates` columns minus `user_id`, `email`.
    - Categories: all `categories` columns.
  - CSV: header row is the union of keys across rows, cells CSV-escaped (`toCsv`, `:237`).
  - XML: `<?xml …?><root_name><exported_at/>…<item>…</item></root_name>`, element names sanitised (`toXml`, `:168`).
  - User export (auth required): `{exported_at, user{user_id, profile}, projects, contributions, bookmarks{project_id,created_at}, updates, comments}`. CSV uses "readable rows" (Section, Record Number, Export Date, Access Role, plus humanised keys) (`:332`, `:422-485`).
  - Project export (owner or member): `{exported_at, access_role, project, categories{category_id, categories{title,sdg_id}}, resources, updates, comments, members{user_id,creator_id,created_at}}`. Team members get `project` with `bank_acct`/`wallet_address`/`email` removed (`:494-586`).
  - Limits: 10,000 records per section and 10 exports per hour per user (`:5-7`).
- **Playwright scenarios** (`legacy:e2e/`, fixtures in `e2e/fixtures/`, config `legacy:playwright.config.js`):
  - `auth.spec.js`: sign-in and sign-up form fields, placeholders, links between them.
  - `navigation.spec.js`: redirects to sign-in for `/profile`, `/profile/edit`, `/project/create`; public pages reachable.
  - `public-pages.spec.js`: home, explore, the 4 legal pages, the 2 resources pages load.
  - `explore.spec.js`: CTA navigation, top/all sections, empty state, filter sidebar, breadcrumbs.
  - `project.spec.js`: create redirect when signed out; detail page shows title, SDG tags, funding.
  - `project-create.spec.js`: store API accepts valid data and rejects invalid data; create link shown.
  - `bookmark.spec.js`: follow/following toggle; owner sees Edit; signed-out behaviour.
  - `export.spec.js`: JSON and CSV export content types and data; per-project export.
- **Legal pages, all "Last updated: March 2026". Needs legal review:** privacy `legacy:src/routes/(legal)/privacy/+page.svelte`, terms `legacy:src/routes/(legal)/terms/+page.svelte`, cookies `legacy:src/routes/(legal)/cookies/+page.svelte`, DPA `legacy:src/routes/(legal)/dpa/+page.svelte`. They name Supabase and Sentry as processors, which will change with the new stack.
- **DPG criteria text** for prompts: `evaluator:references/criteria/*.md`, pending license confirmation (§5).
- **Product docs** worth reading: `legacy:docs/PRD_V2.md`, `docs/USER_JOURNEYS.md`, `docs/SCOPE.md`, `docs/DPG_COMPLIANCE_OVERVIEW.md`.

## 9. Not carried forward

- Supabase Auth email + password login, the service-key session client, and admin sign-up without email verification.
- Float money columns (`funding_goal`, `current_funding` as `double precision`).
- `bank_acct` and `wallet_address` fields, and any banking or wallet collection.
- The repo-level, unsigned GitHub webhook and lookup by repository URL. Replaced by a GitHub App with HMAC and delivery dedup (P1.6).
- The out-of-process, operator-run `dpg-evaluator`, its `evaluation_queue` table, the free-form `dpgStatus` JSONB, and the "7/9 to qualify" threshold. Replaced by the versioned rules engine (P1.9).
- Plaintext OAuth token storage.
- In-memory rate limiting.
- Hard-coded Supabase storage URLs for SDG icons and default avatars.
- Env-var quirks: the old `VITE_SUPERBASE_ANON_KEY` typo (already fixed in code, but still described as "must be preserved" in `legacy:CLAUDE.md:61` and `.env.example`), and server secrets with a `VITE_` prefix.
- Gamification fields (`profile.points`), and the legacy `dpg_status` / `project_dpg_status` tables (`legacy:src/lib/server/repo/dpgStatusRepo.js`). Both are superseded by `packages/dpg-standard`.

## 10. Data migration

**Parked. Not decided.** This audit makes no decision on whether, what or how to migrate legacy data. Row counts and live RLS state are to be requested from the maintainers first.
