# Government action tracker maintenance

The tracker supports understanding, discussion and implementation. It is an editorial collection of public facts, not a claim that OneTomorrow prompted any action or speaks for all affected people. The first records are independently sourced examples. They do not represent a complete global inventory or compare officials' performance.

## Add or update a record

1. Identify a specific government action or a verified public response to OneTomorrow. Use an authoritative, public HTTPS source and check the document, date, jurisdiction, responsible authority and actual scope.
2. Add an entry to assets/government-actions-v4.json with a stable unique ID and a government level. Choose independent_action or outreach_response for record_type. Use outreach_response only when a public source supports that connection. Never publish private correspondence, contact details, addresses or a person's account of sending a request without permission.
3. State what was announced or adopted, what is known about implementation, what is known about outcomes, and a follow-up question. A promise or a law is not proof of implementation or success. Mark unknowns explicitly. Do not label an unanswered request as ignored without documented receipt, a reasonable context and an accurate description of what is known.
4. Include source name, URL, date of action when known, and the date the record was checked. Use optional supporting_sources (array of name and public HTTPS URL) to distinguish a formal rule, government announcement, current implementation route and independent public audit. Use review_note for access or verification limitations. A search-index-only check does not replace the earlier full review date. For time-sensitive actions, an optional `suggested_recheck` date can identify when a fresh review would be useful. It is not a scheduled task or a promise of review; a maintainer must perform it. Describe uncertainties, disagreement, intended benefits, possible harms, practical resources and who has authority to act. These may be added as evidence becomes available. Keep an independent action distinct from a response to the project.
5. Run npm test and npm run build. The build validates and renders the records into the accessible HTML tracker. Review the result, verify links and review dates, then publish through the normal change process. If changing the public JSON after deployment, increment its filename and update its references because assets use immutable caching. Preserve previous snapshots byte-for-byte; the current tracker links only to the current snapshot.
6. If a record becomes stale, correct it with a dated explanation and preserve the history in version control. Avoid scoring or labeling a person as supportive or opposed based on absence of evidence. Document an official response fairly and link the original source.

## Privacy and correction

No visitor submission form or tracking is included. Public GitHub contribution routes require a separate account and are visible to others. Contributors should submit public sources without personal details. If sensitive information is posted by mistake, do not copy it into a new issue or commit; follow the platform's removal process. A correction or challenge should be evaluated against sources and recorded in version history.

## Coverage

Local, provincial, state, national, regional and global examples are illustrative and geographically incomplete. Geographic coverage, enforcement, impacts and local experiences are not inferred from a legal text. No OneTomorrow outreach response is recorded. Add sources from multiple regions, sectors and perspectives as they can be verified.
