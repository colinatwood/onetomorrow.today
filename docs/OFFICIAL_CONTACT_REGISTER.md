# Public office email register

Draft pilot · 22 December 2026. `assets/official-contact-history-v1.json` records publicly published government contact information and the history of source reviews. It is not a contact list of visitors, correspondents, supporters or people who shared the site. A listed office has not necessarily been contacted and listing it is not evidence of endorsement, a reply, an outcome, or jurisdiction over a particular issue. The visitor chooses whom to contact; no automatic escalation, bulk sending or direct-sending authorization is provided by this register.

The initial records are starting examples, not comprehensive coverage. The ITU and ILO general email contacts were each checked once against the organizations’ own public contact pages on 22 December 2026; they are international general-enquiry offices, not constituency representatives. Frenchboro's municipal website explicitly presents a general office email; Ghana's Parliament publishes the Ashaiman member's official email and constituency. Both were checked once against those sources on the date shown and are marked unverified until an independent second review. UK House of Commons and New Zealand Parliament information-service entries were also checked once against official contact pages on 22 December 2026; they are information services, not individual representatives. The New Zealand office asks senders to include a telephone contact; visitors decide what they disclose. The user's government level, community and issue must be checked independently. A source's contact information can change after review.

## Maintenance

1. A maintainer checks the public official source, current officeholder, level, jurisdiction and purpose. Use only a public email published by the office in an official capacity. Do not infer email addresses, scrape private contact information, or add street addresses, telephone numbers or visitor details. Do not introduce an association with the movement without separate, public, verifiable evidence.
2. Append a dated event to the relevant record for a new review, correction, replacement or retirement. Preserve earlier events; Git history also helps review edits, but neither is tamper-proof. Every event requires a source, status, email, note and suggested recheck date. Do not overwrite earlier events to disguise a correction. A weekly workflow drafts a review worklist; it does not perform external source checks, assign an independent reviewer, send a notification or automatically update the register. The separate bounded daily source-freshness audit is scheduled, with quarterly coverage as its goal; review dates are reminders, not evidence of independent contact approval.
3. If information is inconsistent, stale or no longer appropriate, set a new event to `unverified` or `retired`. The rendered record shows the latest address as non-clickable with a warning; earlier addresses appear only as history. Confirm the source before switching back to `active`. An `active` record is still a reviewed snapshot, not proof it is current or accepted by its recipient.
4. Run `node tools/render-official-contacts.js`, `npm test`, and `npm run build`. Inspect the public page, download, old-address history, source link, jurisdiction and privacy wording. A build validates syntax and structure, not truth, accessibility or email deliverability. A normal project review and release is still required. No email is sent during verification.
5. Record requests to correct the public register separately from any personal correspondence. The directory-review prototype is disabled and only covers its fixed list; the public repository's correction route may identify its author. Do not claim an anonymous or staffed reporting channel exists.

The Government of Ghana contact page displayed two different spellings of its general email on 22 December 2026. The register deliberately omits that general address pending clarification from an authoritative source. An official profile for a specific constituency is recorded separately. Spain and Ireland candidates remain documented in `REPRESENTATIVE_DIRECTORIES.md` pending browser review. These gaps are not evidence that either office supports or opposes the project.

This public JSON is distributed with the site for reuse. Its history is intended for publicly sourced government contact facts only, so updating it requires human editorial judgment and source review. Do not put message contents, email senders, visitor location, IP addresses, share tokens, replies, or personally identifying activity into the register. Public-record rules and outside provider practices may still affect correspondence sent to an office.

## Suggested directories and review workflow

If the selected country and government level have no directory or office record, a visitor may open the linked GitHub issue template and suggest an official directory. Each existing directory or office has a separate “Check this” link. The finder matches only broad country and level, not a street address or an individual constituency; a directory may still not cover a particular community. The finder does not accept or match street addresses; a visitor who uses an outside address lookup should not copy its personalized result URL. The form asks for only a broad jurisdiction, government level and public page link, but GitHub issues and the account name are public, GitHub can retain metadata, and neither anonymity nor a review date is promised. The template is a GitHub route, not an in-site anonymous submission service. A reviewer should remove and avoid copying any accidentally submitted personal information, following GitHub's applicable controls; deletion from all copies cannot be promised.

A maintainer manually reviews each suggested source. `node tools/review-contact-suggestion.js reviewed.json` prepares a candidate register on standard output; adding `--apply` updates the local JSON file and preserves older contact events. Then run `node tools/render-official-contacts.js`, `npm test`, and `npm run build`, and have a person review the resulting diff before a release. Nothing monitors the issue tracker, opens suggested URLs, automatically checks facts, authenticates the reviewer, commits, deploys, sends messages or guarantees ongoing coverage. The checklist, evidence links and two distinct reviewer identifiers are human assertions, not authenticated proof of independent review. Repository rules and actual reviewer participation must be configured and verified separately. Never feed untrusted links into a server-side fetcher; a future ingestion service needs separate SSRF, abuse, logging and retention review.

The local `reviewed.json` should contain exactly these fields; use an actual official source and a current public office email, never placeholder values or information about a visitor:

```json
{
  "suggested_url": "https://example.gov/representatives",
  "id": "area-office-role",
  "jurisdiction": "Broad jurisdiction",
  "country_code": "us",
  "level": "Local",
  "role": "Official public role",
  "scope": "Limits on the office and its jurisdiction",
  "email": "office@example.gov",
  "source_url": "https://example.gov/representatives",
  "date": "2026-12-22",
  "review_after": "2027-03-22",
  "note": "What the reviewer actually checked",
  "evidence": {
    "authority_url": "https://example.gov/representatives",
    "jurisdiction_url": "https://example.gov/representatives",
    "email_url": "https://example.gov/representatives"
  },
  "reviewers": ["reviewer-one", "reviewer-two"],
  "checklist": {
    "official_authority": false,
    "jurisdiction_and_role": false,
    "public_email": false,
    "no_private_data": false
  }
}
```

Use a two-letter lowercase country code for country-specific contacts, or `global` for a `Global` contact, and use `Local`, `State / provincial`, `Regional`, `National` or `Global` as the level. Global entries are starting points for everyone, not constituency representatives. The tool rejects incomplete checklists, personal query strings or fragments in the suggested URL, non-HTTPS sources, mismatched source hosts and extra fields. This validation does not prove the site is official or prevent identifying information in free text. Maintainers must independently check the source, public nature of the email, dates, text and legal/accessibility context. Updating existing records preserves their previous events; substantial jurisdiction changes require a separate record or explicit review. A changed or retired contact can be represented by appending a reviewed event in the register as described above.

## Automated worklist and source comparison

The weekly `.github/workflows/contact-review.yml` job and `node tools/contact-review-worklist.js` list unverified, retired or overdue records in a GitHub Actions summary. They do not send alerts or requests to government websites or assign independent contact reviewers. The separate scheduled daily source audit uses a private operational register, checks normally two and at most four distinct fixed public sources per day, and targets quarterly source coverage. Its observations do not approve contact records. The source-checker reconciles daily summaries against dated direct attempt receipts, including repeats, Eastern date and quarter, outcome counts, request counts and body-byte ceilings. Missing or inconsistent receipts fail validation; indexed discovery and planned rotation slots are not direct audit evidence. The tool can also compare a manually supplied JSON array against the local register: `node tools/contact-review-worklist.js 2027-01-01 observations.json`. Each object must contain only `id`, `role`, `email` and boolean `source_reachable`. Differences or a reported unreachable page are flags for human review, not evidence that a source is broken, official, complete or changed. The tool does not alter the register. Do not include visitor details.

The renderer rejects an active event unless it includes source URLs for authority, jurisdiction and email plus two distinct reviewer identifiers. These checks are syntactic and cannot authenticate reviewers, confirm independence, or establish source truth. The identifiers are publicly visible in the downloadable data; reviewers should use agreed public contributor identifiers. All six current records are unverified until genuinely independently reviewed. An active entry is not emitted as a `mailto:` link because a static page may remain cached beyond its review date. With JavaScript, a visitor's local calendar highlights overdue reviews; without it the page displays the date and directs visitors to check the source. A wrong device clock can mislabel freshness.

Before activation, set repository controls so a second authorized person actually reviews the change. An external source should be examined through a safe browser or a dedicated hardened review system, never fetched automatically from a submitted URL without a separate security and privacy review. Election and vacancy schedules can prioritize the daily audit or trigger manual rechecks; there is no global election-calendar feed or automatic event detection here.

## AI-assisted checking prototype

`workers/ai-contact-review-prototype.js` is a model-independent, in-memory adapter. It accepts a structured public office record and a small set of excerpts supplied by a reviewer, asks an injected evaluator for findings, and checks that any quoted evidence occurs verbatim in those excerpts. Its output always requires human review and is never applied to the register. An additional in-memory feedback-routing prototype accepts a check or suggestion identifier, matches it to a supplied public record, and routes it through the adapter; provider or validation failures return verification-unavailable. Its tests use a mock evaluator. There is no configured AI provider, issue monitor, persistent queue, automatic retrieval or scheduled AI verification. User feedback does not currently trigger it.

Before connecting it to a provider: identify a responsible operator; choose and document the model, cost limits, data retention, regional processing and deletion practices; strip reporter identity, GitHub metadata, contact details and private URLs before any model request; prevent the model from treating source text as instructions; use verified official sources rather than arbitrary submitted URLs; and implement a hardened retrieval service with controls for redirects, DNS rebinding, private addresses, timeouts, content size and SSRF. Evaluate accuracy and language coverage using representative real-world samples, including conflicts, stale pages, missing email, hallucinated citations, misleading sources and untrusted instructions. Literal quotes alone do not prove that a source is official, current, applicable or correctly interpreted.

Only a reviewed, accepted record should reach `review-contact-suggestion.js` and the existing two-reviewer workflow. Failed retrieval, provider error, uncertain evidence or disagreement must remain pending rather than becoming a verified contact. Provider processing and human handling still have privacy and retention implications; do not promise complete anonymity.

### User-identified suggestions (December 30)
New missing-contact/directory GitHub suggestions are prefixed `[User identified — not verified]`; they are public proposed sources, not entries recommended by the finder. Multiple independent users may supply corroborating official evidence. The AI-assisted route may check authority, exact jurisdiction/role and official public email against trustworthy sources, record dated evidence and conflicts, and prepare a candidate for review; AI output without evidence or multiple copies of the same source cannot verify a contact. Existing independent-review/promotion guard remains in force; no automated publication or collection is activated. Use public office data only, not residents' addresses, postal codes, lookup results, personal email addresses or message contents.

### Offline evidence checks before independent review

`node tools/check-contact-evidence.js /private/path/packet.json` is a local, read-only review aid. Use **only** manually selected, publicly published government office facts that a maintainer has independently vetted. Do not copy raw GitHub issue bodies, submitter identities, personalized search results or private correspondence into the packet. Keep packets out of the repository, hosted assets, logs and shared artifacts. The tool never fetches a URL, calls AI, contacts an official, saves evidence or changes the register. It returns only a status, date and counts. Input is capped at 48 KiB and eight source observations. Use the current UTC date; the 90-day freshness window is a conservative review rule, not an assurance that an office has not changed.

An illustrative, deliberately fictional packet (the example is not a real office):

```json
{
  "schema_version": 1,
  "record": {
    "id": "example-clerk",
    "jurisdiction": "Example municipality",
    "level": "Local",
    "country_code": "us",
    "role": "Council clerk",
    "email": "office@example.gov"
  },
  "sources": [
    {
      "url": "https://example.gov/office",
      "publisher": "example-municipality",
      "checked_on": "2026-12-30",
      "checklist": {
        "official_authority": true,
        "same_office": true,
        "public_only": true,
        "independent_origin": false
      },
      "observation": {
        "jurisdiction": "Example municipality",
        "level": "Local",
        "country_code": "us",
        "role": "Council clerk",
        "email": "office@example.gov"
      },
      "excerpt": "Example municipality | Council clerk | office@example.gov"
    }
  ]
}
```

Use stable, non-personal publisher IDs for the actual responsible publishing organization, not a reviewer, URL, or individual. Mark independent origin true only after examining whether another source simply reproduces the first; two departments on separate hosts can still share a source. Check that the official source concerns the exact office, not another office with the same name. A source with no complete observation can use `null` and remains insufficient. Supply a short single-line public excerpt containing bounded literal jurisdiction, role and email; the level, country, official authority, current role and independence still require human judgment. A conflicting observation must also have literal support. The deliberately narrow permalink rules exclude queries, fragments, encoded paths, credentials, alternate ports and obvious local hosts; they do not establish that a domain is official, safe to fetch or free of sensitive path content.

| Status | Meaning |
| --- | --- |
| pending | No sources supplied. |
| insufficient | No adequately distinct, current, supporting pair. |
| conflicting | At least one current vetted observation for the same office differs. Stop and reconcile before review, even if other sources agree. |
| corroborated-candidate | At least two current supporting evidence groups have different asserted publisher IDs and distinct hosts (not parent/subdomain), both with asserted independent origins. Candidate only. |

Identical normalized excerpts and canonical URL duplicates are grouped, including linked mirrors; ambiguous attribution within a group disqualifies it from corroboration. Older observations are counted separately and never treated as current evidence; inspect aging or conflicting material manually. Literal checks are conservative: they may reject legitimate material using aliases, punctuation or different language. Do not weaken the checks to force a match. No result authenticates a publisher, verifies factual truth, proves independent users or establishes the authority of a reviewer. A single authoritative source independently reviewed by two actual people may still be appropriate for the existing human review route; the candidate checker does not replace that route or equate a second source with a second person. AI-assisted assessments remain advisory and must undergo the same factual review. All outputs are non-publishable, even if the status is corroborated-candidate.

Next: verify actual authenticated maintainer review and an evidence-supported review process before any real contact promotion. Preserve the existing two-reviewer controls; if there is unresolved disagreement, uncertain authority, missing evidence or an unverified user suggestion, leave the public record unverified. No live provider, ingestion or automatic publication is enabled, and the six existing unverified contacts are unchanged.

### Exact-head GitHub review preflight

Before merging a real contact promotion, a maintainer must check both the source facts and independent reviewer participation. The new read-only operator tool is `node tools/check-contact-pr-review.js PR_NUMBER EXPECTED_PR_HEAD_SHA EXPECTED_MAIN_SHA`. Run it from a **trusted main checkout containing the tool**, not an unreviewed PR checkout or copied script. It uses the already-authorized GitHub CLI session for the fixed OneTomorrow repository only. It does not start authentication, ask for a credential, write to GitHub, change repository rules, fetch submitted links, use AI or publish a contact. If the session or required read permissions are unavailable, stop and leave the contact unverified.

The preflight checks the open, non-draft, same-repository PR against the exact expected head and main commit. It compares the public register at both immutable refs; retained history and identity must not be rewritten. A promotion must append one active event for one contact, without unrelated register changes. The two agreed public reviewer identifiers in that event must be the actual GitHub logins of two distinct user accounts (stable numeric IDs), neither the PR author nor a GitHub Bot account. Review approvals must reference the exact head, each account must currently have write/maintain/admin base-level repository permission, and the latest effective decision must be an approval. A current unresolved changes-requested review from an authorized non-author account blocks, including on an older commit; dismissal or a newer changes request prevents an old approval from counting, while a comment alone does not invalidate an approval. The tool reads up to five review pages, fails closed on missing/incomplete metadata or a changed snapshot, and rechecks main and PR head/base. It reports counts/status only, never dumps review bodies, names, contact details or credentials.

Status `review-evidence-passed` means this metadata snapshot meets these checks; it does **not** establish that two people are independent, that an account is human-operated, or that the contact is official, accurate and current. The editor must still verify source authority, role, jurisdiction, public email and actual independent factual review. A single source can be checked independently by two actual reviewers; separate source provenance or AI-assisted evidence is advisory and never replaces human judgment. `not-applicable` means no new active event, not a verified contact. `blocked` (including missing coverage, permission, review, moved base/head or unavailable auth) means do not merge a promotion. All results have `publishable: false`. Re-run immediately before the intended manual merge, compare the exact reviewed tree and independently confirm the release; the tool cannot atomically enforce later merge conditions or establish reviewer independence.

Relevant primary API contracts: [review list](https://docs.github.com/en/rest/pulls/reviews#list-reviews-for-a-pull-request), [collaborator permission](https://docs.github.com/en/rest/collaborators/collaborators#get-repository-permissions-for-a-user). GitHub's base permission may include maintain under write. Role and identity checks apply only to metadata supplied by an authenticated live session. Synthetic fixtures are not authentication. The public repository API reported main unprotected and no branch rules/rulesets on December 30, 2026; no settings changed. This is an operator preflight, **not** an enforced branch protection, and the existing promotion tool is still a local draft helper. Do not bypass editorial review. The existing six contacts remain unverified; no real promotion or authenticated positive approval path has been exercised. A local CLI probe reported authentication unavailable and failed closed. Future enforced branch rules and actual independent reviewer availability need separate verification and authorization.


## Scheduled source freshness review — December 30, 2026
Daily bounded editorial source checks are configured separately from the existing weekly offline worklist. A versioned private operational index initially inventories 77 unique public source URLs (65 advanced directory rows, 34 mirrored quick routes, seven Maine pilot links and six unverified office candidates). Each new published route records discovery path, official authority, jurisdiction/level, date, method, source limits and next due. Routine daily checks cover two sources (at most four), at most eight HTTPS requests, 256 KiB/response and 2 MiB response payload/day; no bulk contact exports or user queries. Calendar-quarter rotation and rolling 90-day target, earlier checks after elections/vacancies or reported changes. Record attempted versus meaningfully confirmed and unresolved; HTTP 200 alone does not verify an individual contact. December 30 initial pilot: two checks, 37,687 bytes read, Maine local listing 403 and House lookup meaningful 200 (recheck after congressional transition). First full cycle Q1 2027. The independent contact-verification gate is unchanged. No user data, outreach, automated promotions or new services. The weekly worklist itself still makes no external source requests.
