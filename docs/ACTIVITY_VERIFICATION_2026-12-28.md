# Activity prototype verification — 2026-12-28

This record describes a local prototype, not a deployed or independently audited service. No real visitor information was used.

## Verified locally

- The existing test suite exercises consent, reporting thresholds, separate public and private capabilities, link retirement, disabled-by-default routes, and coordinated aggregate updates using simulated requests and in-memory storage.
- `node --experimental-sqlite tools/test-activity-sqlite.mjs` runs the same synthetic workflow through a local SQLite database and a test-only serialized transaction wrapper. It checks concurrent requests, explicit consent handling, aggregate counts, suppression, separate capabilities, rollback when the second of two writes fails, reopening the database, and logical deletion of link-specific records. The global aggregate intentionally remains after link deletion.
- The database is synthetic and removed after the test. Logical row deletion does not establish physical erasure of database pages, filesystem snapshots, or backups.

## Still required before enabling the service

1. **Local entrypoint drafted (see `ACTIVITY_PREVIEW_CHECKPOINT.md`).** A separate synthetic-only Worker/Durable Object class and configuration exist; the public Worker and Pages handlers deliberately fail closed. Real runtime compilation, binding-based tests and independent review remain outstanding.
2. In an isolated account-controlled environment, test actual transaction behavior and rollback, simultaneous requests, restart and recovery, expiration, deletion, retained backups and restore behavior. Local SQLite is not a substitute for Cloudflare runtime testing.
3. Design and independently review real abuse and automation controls, capability handling, endpoint authorization, consent integrity, report suppression, link enumeration resistance, and threat models. Origin checks and a mock guard are not authentication or abuse protection. Shared links and metadata can still create privacy risks.
4. Inspect account-level request logs, analytics, security events, retention, backups and third-party processors. Document deletion limitations accurately and confirm operational procedures before collecting data.
5. Verify accessibility and translations with the actual browser test suite and human review. This workspace cannot run Playwright because its test dependency and browser executable are unavailable.
6. Verify the production deployment and exact revision separately. Local tests do not establish what is live. Keep all endpoints disabled until the above work is complete.

Cloudflare Email Service has its own retained sending-event records. A sender address, recipient and other email metadata are personal information; the site must not promise that no identifiable information is ever processed or retained when sending email. Email sending remains a separate disabled feature pending review.
