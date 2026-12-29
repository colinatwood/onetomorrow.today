# Global activity totals: definitions and implementation requirements

Working design, 28 December 2026. No global counters are deployed. The project owner selected consented visits, rather than counting unique people. The status page displays “Not available” until measured values and the safeguards below are verified; unavailable must never be shown as zero.

## What the numbers would mean

| Public label | Proposed source | What it does not mean |
| --- | --- | --- |
| Consented visits | A single optional, affirmative count for each accepted visit, across eligible public pages; count only after the visitor agrees. | Unique people, total traffic, support or adoption. Reloads, repeat visits and abuse can inflate it; opting out is always allowed. |
| Contact emails | Accepted send requests for the configured project sending service, if that service is later enabled and can safely update an aggregate. | Emails actually delivered, read or answered. Drafts sent through personal email apps or external forms are invisible to the project and must not be included. |
| Visits from shared links | Consented visits opened using a valid optional shared link, not every use of a share button. | Number of links shared, unique recipients, agreement, persuasion or policy impact. A consented shared-link visit may also be included in consented visits; do not sum the categories as separate people. |

Every displayed value needs a period, scope, last successful update, operational source, and caveats. Explain suppression, outages, backfill, and resets. Never infer a numerical total from an unavailable service. False or missing updates must leave the last verified value marked stale or show “Not available”; they must not silently reset to zero.

## Privacy and reliability gates before implementation

1. Provide clear, accessible, local-language consent before any request for counting, including visits without a share token. Refusal, closing the prompt and no JavaScript leave content and untracked sharing usable. Do not count opening a draft as an email send or clicking Share as a successful share.
2. Specify a trustworthy atomic aggregate-only storage design and its operator. Do not create visitor IDs, accounts, cookies, fingerprints, per-person logs, raw events or referrer histories. Confirm how retries, bot abuse, anonymous rate controls and failed writes affect accuracy. No-id aggregation cannot reliably deduplicate people or guarantee immunity from abuse.
3. Review Cloudflare and any other provider's network/security processing, logging, access, retention, backups, geographic handling and deletion mechanisms. The application cannot promise that third parties see no IP addresses or keep no records. Disclose configured practices, not aspirations.
4. Decide collection periods, retention and publication thresholds before enabling. Consider small groups, repeated snapshots, differencing and correlated categories. Thresholds alone are not enough to prevent inference; suppress or do not publish a breakdown that cannot be protected. A global total must not be presented as proof of anonymity.
5. State before consent that an individual contribution generally cannot be identified and removed after irreversible aggregation. Define and verify how an entire aggregate is retired, including caches and backups, and what third-party records cannot be erased. Do not promise per-person deletion that cannot be performed.
6. For direct sending, first complete `DIRECT_SENDING_SETUP.md`, including recipient authorization, actual provider retention, previews off, cost, anti-abuse, controlled inbox tests and operator approval. If the provider accepted a message but updating the aggregate fails, do not retry the send to repair the count. Define idempotency and reconciliation without keeping a visitor-level ledger before showing a total. If that cannot be achieved, keep the email count unavailable.
7. Review accessibility, translations, threat modeling and independent operation before release. Test concurrent increments, unavailable storage, retries, consent withdrawal before submission, bots, consent ignored/declined, mobile and no-script use, suppression and data expiry. Document responsible owners, actual settings, limitations and correction/rollback steps. Obtain any necessary deployment authorization through the normal project process.

## Existing prototypes and boundaries

A new offline global-period policy models consented visits, the shared-link subset and accepted emails as numeric aggregates. It freezes counts at the end of a fixed period, hides small totals and suppresses the shared subset when simple subtraction would expose a small remainder. This is a partial safeguard, not protection against all inference. Email acceptance must come from a trusted sender; the policy does not verify delivery or deduplicate retries. There is no database, production transaction adapter, mounted consent UI, abuse control, country breakdown or deployed counting service. `functions/api/global-activity.js` always returns unavailable without reading the request.

`functions/api/share-impact.js` currently returns unavailable without reading the request. `workers/share-aggregate-policy.js` is a pure per-link prototype and does not supply a global count, service or production storage. The direct-sending service is disabled until configured. A public status panel does not activate measurement. Project code and mock tests alone do not verify the deployment or provider.

## Global visit consent component

`assets/global-visit-consent-v1.js` is an unmounted, English-only prototype. It sends no request before an explicit yes, consumes the offer before a single submission, sends only `{consent:true}` with credentials omitted, and never retries automatically. Declining closes the prompt without a request. The disabled endpoint always returns 503. The component is not loaded by any page and does not count visits. A production integration needs coordinated consent for shared links so that one visit is not counted twice; it also needs an independently verified service, translated and accessible language, timeout and failure review, and all gates above. Browser and screen-reader testing remain outstanding.

## Transaction boundary prototype

`workers/global-activity-store.js` models a single aggregate period using a transaction function supplied by a future trusted adapter. A serialized in-memory test double exercises concurrent updates, rollback on failure, suppressed reports, and whole-aggregate primary deletion. The prototype does not supply a database, verify a real provider’s atomicity or backups, authenticate callers, deduplicate events, prevent abuse, or verify consent or message acceptance. Individual deletion after aggregation remains unavailable. Both the global endpoint and public counts remain unavailable.

## Coordinating global and shared-link counts

`workers/activity-coordination-prototype.js` models one explicit consent updating both the global aggregate and one pre-bound link aggregate inside a single injected transaction. It rejects unexpected fields and requires country to be null for ordinary visits or a broad country code for a shared-link visit. A real server must derive country from trusted provider metadata; it must not trust a visitor-supplied location. If either update fails the whole transaction must roll back. The in-memory adapter tests that contract but does not establish real provider atomicity. No backend is connected, no capability validation or replay protection is implemented, and no individual visit records are created by this model.

## Cloudflare transaction adapter prototype

`workers/cloudflare-aggregate-adapter-prototype.js` implements the transaction interface over the documented asynchronous `storage.transaction()` and transaction-scoped `get`, `put`, and `delete` calls for a single SQLite-backed Durable Object. It validates aggregate shapes and uses only one global record and a trusted opaque link-record key. The existing coordination logic can update both records within that one object’s transaction. Do not pass a management secret as a record key, accept a record ID directly from an untrusted request, perform email or other external I/O inside a transaction, or use this code as authentication. A single object for all traffic may create scalability and cost limits; sharding global and per-link state into separate objects loses this single-transaction guarantee and needs a different design.

The adapter is unwired: no Cloudflare Worker class, binding, namespace, API route, access control, key resolver, retention schedule or deployment is provided. Its unit test uses a serialized mock, not the Cloudflare runtime; no real provider atomicity or throughput is verified. A primary delete does not prove deletion from backups or recovery. Cloudflare documents point-in-time recovery for SQLite-backed Durable Objects (up to 30 days), so retention and deletion expectations require explicit review: https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/ . Never promise individual removal after aggregation.

## Local integration flow

`tools/test-activity-flow.mjs` connects the existing consent interfaces, capability registry, transaction boundary and aggregate policies using synthetic in-memory storage and simulated endpoint handlers. It checks that declining makes no storage request, each accepted shared-link visit increments both aggregates once, an ordinary opted-in visit affects only the global aggregate, a deleted link cannot cause a later global increment, completed-period results are viewable through the private management flow, and primary link retirement leaves already combined global totals unchanged. Country is fixed trusted test metadata and is not supplied by the visitor.

The test does not call the disabled real endpoints, exercise a Cloudflare runtime or prove provider retention, abuse protection, authentication, accessibility, uniqueness or deletion from backups. Its test handlers and serialized storage double are not a production backend. No real visitor or message data is used.

## Request boundary prototype

`workers/activity-gateway-prototype.js` models a disabled-by-default request boundary; it is not a Worker export and is not attached to the public Pages Functions. When explicitly exercised with injected handlers in tests, it requires the configured origin for writes, rejects query strings, admits only specified fields, caps streamed JSON at 1,024 bytes, and checks report shapes and small-count suppression before responding. Its admission hook receives an action label, not an IP or submitted code. The shared-visit handler receives only a validated link token and a broad country value from platform metadata; the client cannot submit a country. Email acceptance has no public input route. The output is no-store, and errors do not echo submitted data.

This is not a deployable or privacy-approved service. Origin checks do not authenticate non-browser clients or prove consent; the action-only admission hook is not adequate abuse protection. The existing visitor choice must be independently respected and tested. The code relies on a genuinely trusted Cloudflare `request.cf` object, secure handler implementations and real rate/cost controls; provider/network processing and logs remain outside its control. It has not been tested in the Cloudflare runtime. Never enable by merely setting a flag: real bindings, authentication, abuse controls, observability settings, privacy/deletion review and real-world tests remain open. Cloudflare request metadata: https://developers.cloudflare.com/workers/runtime-apis/request/ .

## Unwired service assembly

`workers/activity-orchestrator-prototype.js` joins the existing request boundary, link registry, aggregate transaction adapter and policies through explicit dependency injection. It defaults to disabled, exposes no Worker export or route, and has no public provisioning or accepted-email endpoint. Its local test uses real Request/Response objects and a synthetic, serial, in-memory storage double to exercise link creation, admitted requests, consent payloads, coordinated increments, final reports, management lookup and primary retirement. Provisioning and period closure in the test are trusted local operations, not implemented deployment jobs.

This test does not establish real Cloudflare atomicity, actual user consent, privacy against traffic analysis, platform logs, rate/cost safety, account configuration, accessibility, deletion from recovery copies, email-delivery counts or a reliable unique-person count. Origin checks and an action-only admission hook are not sufficient anti-abuse measures, and an arbitrary HTTP client can forge a consent payload. The assembly must stay unbound until operational controls and independent review are complete.
