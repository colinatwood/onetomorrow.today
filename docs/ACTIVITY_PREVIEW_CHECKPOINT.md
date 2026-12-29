# Activity integration checkpoint — December 28, 2026

**Status: local synthetic-only implementation; not deployed or runtime-verified.**

## Implemented

- `workers/activity-preview.mjs`: Cloudflare Worker and SQLite-backed Durable Object class. Both public fetch handlers unconditionally return 503 without reading a request. No production switch or forwarder exists.
- `wrangler.activity-preview.toml`: isolated configuration, `workers_dev = false`, `preview_urls = false`, no public routes and a separate SQLite class migration. Observability is disabled in this draft configuration; that is not proof of account-wide logging or retention behavior.
- `workers/activity-preview-service.mjs`: an internal, no-input, synthetic-only verification method uses the real storage interface and existing policies. It refuses nonempty storage, opens synthetic global and link aggregates, exercises explicit-denial, separate capabilities, concurrent accepted synthetic visits, suppression, closed reports, logical retirement and cleanup. The returned result is a status only. The public Worker never invokes it. It must run only on isolated object IDs through an approved internal test runner. A failed run may leave synthetic state; do not reuse that object or delete unknown data.
- Pages now returns an explicit 503 for `/api/share-create` as well as the existing disabled activity routes. No live binding or frontend collection is added.
- `tools/test-activity-preview.mjs` is a Node contract simulation. The existing SQLite test is now specified in GitHub CI; it is a test-only wrapper, not Cloudflare's runtime.

## Local verification

`npm test`, `npm run test:activity:sqlite`, `npm run build` and `git diff --check` passed (Node 24). The synthetic test ran twice from an empty store, preserved an unrelated record when refusing a nonempty store, and verified all four activity Pages endpoints return 503 without reading requests. Static build excludes Worker and preview config. Node emitted a non-fatal module-type warning for existing `.js` ESM prototype imports. Browser accessibility and Cloudflare runtime tests were not run.

## Runtime follow-up (not authorized to deploy)

1. In an isolated test-only environment, install the pinned project dependencies and a reviewed Wrangler version; validate its configuration and bundle. Use a separate binding-based test runner to call `runSyntheticCheck()` on a fresh object ID. No public request or real visitor data should reach the RPC. Verify public fetch paths return 503 even if binding/flags exist. Do not connect Pages or real DNS.
2. Exercise the actual Durable Object transaction implementation, failure injection, concurrency, restart and recovery. A successful synthetic run is not evidence of production security or privacy. Verify no capability appears in output, logs or storage values in plaintext.
3. Design bounded, independently reviewed controls for automated creation/counting, replay, consent integrity, privacy-preserving cost limits, enumeration and denial of service. The synthetic admission hook is intentionally not a real guard.
4. Build a trusted period/lifecycle controller: close fixed windows, suppress before release, expire links after their policy window, remove all corresponding indexes, prevent stale-record resurrection, and verify restart and rollback. Current synthetic closure is manual; no scheduled lifecycle exists. Separate accepted-email counting remains unresolved and disabled.
5. Review actual Cloudflare security events, logs, retained snapshots, point-in-time recovery, processor data and costs. Record verified settings and deletion limitations; never claim physical erasure from logical row deletion.
6. Complete accessibility, fluent translation, security/privacy reviews and owner approval before any real collection or deployment.

Reference documentation (consulted for SQLite-backed Durable Object binding/migration and retention characteristics): https://developers.cloudflare.com/durable-objects/best-practices/access-durable-objects-storage/ . Cloudflare documents a 30-day point-in-time recovery capability; verify account-specific behavior before making retention claims.
