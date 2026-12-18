# Privacy: gates for future updates and statistics

Working design, December 18, 2026. Neither newsletters nor site-level aggregate analytics are enabled in this draft.

## Optional weekly updates

- Require a separate affirmative opt-in for updates; a reply request is not consent. No unchecked-by-default box may be implied consent. Explain frequency, purpose, provider and retention before sign-up.
- Send no more than one recurring update in any seven-day window. Provide an accessible, working unsubscribe link in every message; honor the request immediately and propagate it to the sending provider before the next send. Record the minimum suppression information necessary to prevent re-subscription from an old list; disclose what remains and how it is deleted when safe to do so.
- Provide a deletion request route and verify deletion of subscriber data and copies within the project's control, including exports and processors. Provider logs, legally required records and immutable backups may limit immediate erasure; identify actual limitations instead of promising impossible deletion. No data sales or advertising.
- Before enabling: name an accountable operator; inventory recipients and providers; verify access, retention, deletion, security, delivery, unsubscribe and incident response; test failure paths; publish accurate notices and obtain appropriate legal review. No service is offered until implemented and verified.

## Aggregate-only statistics

- Start with no analytics. Define the smallest useful question and how coarse location and visit counts are computed. Visits cannot be counted across sessions without a definition; exact repeat visits can require linkage that conflicts with aggregate-only collection. Do not infer a user's location or retain individual events or identifiers merely to obtain a metric.
- Evaluate provider request processing and logs separately: aggregate reports do not automatically make underlying logs anonymous. Verify actual fields, access, retention, suppression thresholds, deletion, and vendor terms. Coarse location and low counts can still reveal people; publish only cells that pass a documented disclosure-risk test, accounting for overlap and differencing across releases.
- If only irreversible aggregates remain and no linkage to a person exists, individual contributions cannot reliably be found and subtracted. Communicate this before collection; do not promise individual deletion of an unidentifiable contribution. If that conflicts with the requested deletion guarantee, do not collect the metric unless a design can satisfy both without introducing tracking.
- Prove actual settings and end-to-end behavior, explain tradeoffs accessibly, review local legal obligations and obtain a decision before activation.
