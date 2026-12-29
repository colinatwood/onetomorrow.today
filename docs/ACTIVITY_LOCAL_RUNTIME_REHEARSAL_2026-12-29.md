# R-12 — isolated local runtime rehearsal
December 29, 2026. Local workerd/SQLite verified; **no hosted Worker, collection, public route, or activation approved**.

This checkpoint advances the earlier activity preview work without changing the Worker, Pages API, public build, root package, or provider configuration. Test dependencies are isolated under tools/activity-runtime. The separate read-only CI workflow runs only for relevant changes or manual dispatch.

## Reproduce
From a trusted checkout (no untrusted Worker code):
```sh
cd tools/activity-runtime
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

Pinned Miniflare 5.20261217.1 uses workerd 1.20261217.1; install from the lockfile only. Local Node 24.24.0. The harness reads the exact Worker source and compatibility date from the checked-in preview config (2026-12-28), verifies no public routes, and runs a local loopback-only Worker with SQLite-backed Durable Objects in a temporary filesystem directory isolated from any real visitor data. The published runtime build date is December 17; this is not exact hosted-platform version equivalence. It sets no remote bindings or credentials, disables telemetry, and refuses outbound Worker fetches. No real requests, provider services, or billing changes. The temp directory is removed on exit. The runner uses only predefined synthetic data.

## Results
- Public dispatch and object fetch: 24 GET/POST checks including the RPC-looking path, all HTTP 503 and no-store. Public entrypoint unchanged.
- Exact object via private runtime binding: two sequential plus two concurrent clean rehearsals; after a full runtime disposal/restart, another succeeds. The exact existing synthetic service exercises separate capabilities, consent denial, concurrent writes, fixed report closure and logical retirement.
- A separate test-only derived object holds a synthetic sentinel: existing-state refusal preserves it before and after restart. This is not an extra production export.
- Injected failure on the second aggregate write using the existing adapter with the real local transaction implementation; neither aggregate advances. Retest after restart succeeds.
- Explicit admission, origin and consent denial do not count; capability values absent from logical rows; small closed totals/country cells suppressed; reporting before closure and after expiry denied; explicit deletion and retirement return the test store to empty. No scheduled expiry controller exists. These are logical store checks, not forensic erasure or retained-backup tests.
- **Known activation blocker reproduced:** two identical share-visit bodies each receive 202 and count as two visits. These are events, not verified distinct visitors. No production replay protection/idempotency or approved abuse/cost controls. Do not add persistent identifiers merely to fix measurement without a separately approved privacy design.
- No outbound Worker fetches attempted. Test runner reports only status, no capability or individual data; local logs are not evidence of provider logging behavior.

The local package audit reported zero advisory matches on Dec 29; this is time-bound, not a security guarantee. The test package is not installed by the normal site build. The public static allowlist and deployed APIs are unchanged.

## Keep disabled
No signups, optional sharing measurement or visitor-country collection authorized. No production bindings, remote deployments, or provider data access. Hosted runtime and account configuration, retained backups, deletion guarantees, rate and cost controls, operational ownership, independent privacy/accessibility review, and explicit owner decision remain separate gates. Given the owner's no-collection direction, this is testing for dormant code only, not a recommendation to activate it.

Cloudflare's local-workerd scope and limitations: https://developers.cloudflare.com/workers/testing/miniflare/ and https://developers.cloudflare.com/workers/testing/miniflare/storage/durable-objects/ .
