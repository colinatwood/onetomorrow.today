# OneTomorrow.Today — decision record

Working record · 29 December 2026. Dates denote documentation, not a claim that any external program has been approved or established.

## D-001: One project, three horizons

- **Decision:** Coordinate Today, Tomorrow and Future as connected horizons of OneTomorrow.Today, preserving detailed research histories and the Entity Project connection.
- **Basis:** The owner-provided integrated project index identifies a unified project; the owner asked that work be unified.
- **Alternative:** Separate programs with separate priorities. This was not chosen for coordination; specialist workstreams and existing paths remain useful.
- **Tradeoff and unresolved objection:** A single roadmap could obscure specialist depth or imply organizational integration that has not occurred. Link to detailed source backlogs and identify actual relationships and owners as they are verified.
- **Review trigger:** Owner changes direction or project relationships are confirmed differently.

## D-002: Outcome and evidence discipline

- **Decision:** Map work to common outcomes and distinguish proposals, models, observed results, independent review and implemented capabilities.
- **Reason:** Preserve ambitious exploration while making uncertainty, impacts, dissent and limits visible.
- **Tradeoff:** Documentation takes time; short source-linked records should keep it manageable.
- **Review trigger:** A better evidence standard or material finding changes the assessment.

## D-003: First demonstration is a candidate, not an established pilot

- **Decision:** Prioritize finding one real AI-related decision where affected people voluntarily want support and can influence an outcome.
- **Alternatives:** Start with a broad public campaign or a technical demonstration. Keep these available for future review; select the first case using the master roadmap conditions.
- **Unresolved:** No case, organizer, partner, participants, budget or operating arrangements are confirmed. This record does not authorize outreach or promise a service.
- **Review trigger:** A suitable opportunity and participant feedback, or a decision to choose another demonstration.

## D-004: Website release and remaining verification

- **Decision:** Publish the consolidated v15 website changes through PR #23, merged on 18 December 2026 at commit `49cc1a5771058ab4a5e8e0f099459516ee7c6e11`.
- **Evidence:** Cloudflare reported a successful deployment; the Start Here page was observed live; PR site and automated accessibility checks passed after an ambiguous test selector was corrected.
- **Open questions:** Actual inbox delivery, provider settings, privacy practices and manual accessibility remain unverified. Automated checks do not establish full accessibility.
- **Review trigger:** Provider and manual review findings or changes to delivery behavior.

## D-005: Transfer reconciliation and isolated activity preview

- **Decision (local development, 28 December 2026):** Continue from the verified transferred working copy; do not reapply historical patches. Keep the SQLite activity integration synthetic-only with no public routes, no visitor input and no production deployment.
- **Evidence:** Authenticated GitHub main is PR #30 merge `7fdb09ee5d1b0b25aee75ae710ec829ecca421b1`; push CI succeeded and all 16 non-new patch base hashes match. Local import checksum and reverse-check passed.
- **Tradeoff:** This improves reproducibility without making activity services available. Provider settings, real runtime, lifecycle, accessibility and privacy remain unresolved.
- **Review trigger:** Successful isolated runtime tests, completed production gates and owner authorization. No deployment, sending or contact collection is authorized by this entry.

## D-006: Historical and joint-initiative material reconciliation

- **Decision (local draft):** Retain the no-signup and local-first outreach decisions, honor current activity holds, preserve older documents as provenance, and add corrected MyCity learning content, reserve-study limitations and voluntary adaptation as public draft resources. Entity technical research remains separate.
- **Evidence:** See `ADDITIONAL_MATERIALS_RECONCILIATION.md` and `ENTITY_JOINT_EDUCATION.md`. Source review and simulation are not independent participant outcomes.
- **Review trigger:** Independent editorial, accessibility, stakeholder and release review. No new collection, live outreach or publication is authorized.

## D-007: Canonical source from GitHub and integrated transfer

- **Decision (local consolidation, 28 December 2026):** Base the next reviewable candidate on a full copy of exact GitHub PR #30 main, apply the tested integrated cumulative patch once, then reconcile differences with the transferred working copy. Restore the T05 governance preparation already present on main and retain 12 unreferenced legacy website assets in a private historical archive rather than copying them into the public build.
- **Evidence:** Both transfer manifests verified, patch applied cleanly to the full GitHub source, and the only content difference outside the integrated patch was the duplicated/outdated T03/T05 status. GitHub's existing current governance wording is retained. See `MASTER_CONSOLIDATION_2026-12-28.md`.
- **Review trigger:** Exact candidate build, CI, browser accessibility and provider/deployment review. No production setting, public service, communication or collection is authorized by this record.

## D-008: Current website release and analytics boundary

- **Decision:** Owner approved disabling OneTomorrow's host-level analytics beacon on 29 December. The privacy and smoke-guard update was separately approved and delivered via [PR #36](https://github.com/colinatwood/onetomorrow.today/pull/36), main `8ff211c935f9bed6459b06118009415cfcf6dc07`.
- **Evidence:** Exact release checks passed. Current Cloudflare hosting and security metrics remain; the previous analytics history and individual deletion capabilities are not verified. No direct sending, measurement service, paid option or new collection enabled.
- **Accountable decision-maker:** Repository/site owner for this specific change. Do not infer assignment of program, reviewer, financial or privacy-request roles.
- **Review trigger:** Beacon regression, host configuration change, new evidence regarding retention or a separate proposal to enable data processing. Keep all optional services disabled absent their gates.

## Template for future decisions

Record date, proposed decision, accountable decision-maker, context and source links, alternatives, reasons, affected people, dissent and unresolved questions, expected effects and tradeoffs, evidence status, decision, and review or reversal trigger. Do not invent owners or consensus.
