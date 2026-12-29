# Transfer audit and backlog reconciliation — December 28, 2026

## Scope and evidence

- Original transfer ZIP was preserved without modification. All 534 manifest entries matched SHA-256. The current site working copy is the development baseline; historical project plans and overlapping patches remain archived, not a sequence of migrations to apply.
- Authenticated GitHub: `colinatwood/onetomorrow.today`, default branch `main` = `7fdb09ee5d1b0b25aee75ae710ec829ecca421b1`. PR #30 merged December 23, 2026; GitHub reports no open PRs. Main push workflow `51422750304` concluded success. https://github.com/colinatwood/onetomorrow.today/pull/30
- The cumulative post-PR30 transfer patch contains 53 file changes (16 existing files and 37 additions). Each old blob prefix matches authenticated main; all 37 added paths returned NOT_FOUND at that SHA. The patch reverse-check succeeds on the original transfer. The new checkpoint changes 13 files, of which three more existing-file base blobs match main and seven new paths also returned NOT_FOUND. Thus all 19 existing-file base hashes and 44 new-path absence checks match the expected cumulative baseline. This is targeted reconciliation, not a full checkout comparison: no authenticated Git clone was obtained (TLS certificate error); untouched files have not been compared to the entire Git tree. Check the final patch against a clean authenticated checkout before applying.
- Cloudflare account configuration, actual public deployment revision, external source freshness, historical provider records, manual accessibility and language review are not established. Do not equate a successful GitHub workflow with a deployed revision.
- No changes pushed, published, deployed, or emailed. The original 2026-12-28 transfer remains intact. This checkpoint changes only the new working copy.

## Backlog triage

| Status | Backlog | Reconciliation / next evidence |
|---|---|---|
| Locally verified, not released | I-02 | Targeted GitHub base comparison; local patch, tests, build. Full authenticated checkout and Cloudflare deployed revision before any release. |
| Active development | I-12, I-12a, I-12b | New isolated synthetic-only runtime checkpoint, no public collection; real runtime, lifecycle, security/accessibility, logging/cost and privacy review remain mandatory. |
| Blocked on provider/owner review | I-03, I-08 | Verify account controls, retention, historical records and sending/review paths; keep services disabled. |
| Ready for human and browser evidence | I-01, I-04, I-05, I-09 | Reader feedback, assistive-technology and mobile checks, fluent language review, local outreach comprehension. No outreach sent. |
| Ready for source verification | I-07, I-07a, I-07b, I-10 | Review directory candidates, source/current terms, independent verification, tracker updates and human publication decisions. No claim of comprehensive coverage or live AI review. |
| Ready for accountable owner decisions | I-06, I-11 | Stewardship, disclosures, pilot context, willing participants, response capacity and consent. No partners or funding assumed. |
| Deferred pending release reconciliation | I-13 | Inventory obsolete assets and legacy routes; preserve compatibility until deployed scope verified. |
| Proposed / aspirational | N-01 through L-02 | Preserve five-horizon roadmap; advance only with community, scientific and institutional evidence and consent. |

The older historical research and governance proposals were reviewed for continuity through the transfer handoff, project hub and five-horizon roadmap; this is not a fresh technical/empirical validation of every archived proposal, source or document. The new site backlog remains the single current delivery queue.

## Verification

The original transfer passed the site test suite, local SQLite simulation and build. Browser accessibility could not run: project Playwright dependency/browser unavailable; offline dependency install failed because required packages were not cached. The global `playwright` command does not support the project's `test` invocation. This is a missing test environment, not an accessibility pass. PR #30's checks concern the older merged revision only.

The subsequent checkpoint passes `npm test`, `npm run test:activity:sqlite`, `npm run build`, and `git diff --check`; the static build excludes the Worker code and preview configuration. The new synthetic activity test and CI SQLite step keep all public activity unavailable. Test evidence and remaining gates are recorded in `ACTIVITY_PREVIEW_CHECKPOINT.md`. Do not infer live features from prototype or test data.
