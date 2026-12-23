# Direct email sending — retention research

Research snapshot: 21 December 2026. Provider documentation can change. This is a comparison of published claims, not an audit, contract, or confirmation of account settings.

## Requirement

A visitor may choose a reply address and ask OneTomorrow to send a message to a public office from an authenticated project address. The project should not maintain a mailing list, retain messages or visitor addresses in its application database, or claim that third parties never process information. The visitor must be told which provider handles the message and what records may persist. The recipient's email system and any public-records obligations are outside the project's control.

The visitor-provided reply address is not proof of identity. A recipient should be told that it is unverified unless a practical ownership-verification mechanism is added. Spam and abuse controls themselves may process network or device information. A transport acknowledgement is not proof of delivery or reading.

## Comparison

| Provider | Content and metadata documented by provider | Other logs and limits | Assessment against strict no-retention goal |
| --- | --- | --- | --- |
| Lettermint | Says message content, recipients and message metadata can be deleted upon delivery with zero-day retention. Default is 28 days. Its short-retention announcement says zero-day settings require the Pro plan and provider approval. | Application, delivery and security logs are kept up to 14 days. Deleted material can remain in backups for up to 14 days. Confirm exactly which fields appear in each log, handling of failed or delayed messages and individual erasure. | Promising for message-content minimization, but not verified to satisfy zero retention of identifying logs or backups. |
| Cyso | Says message data can be configured not to be stored or for zero to 30 days. | Says metadata is stored for one to 30 days. Confirm what fields are included and how deletion works. | Does not meet a literal no-metadata-retention requirement as publicly described. |
| Cloudflare Email Service | Documents individually queryable sending events including sender, recipient, subject, message ID and error information for 31 days. | Email preview can store full content for about seven days; newly onboarded sending domains have it enabled by default. The setting can be turned off. Whether event retention can be disabled or reduced has not been established. | Current documented event retention conflicts with the project's aggregate-only aim. Prototype stays disabled. |
| Scaleway Transactional Email | Says email content is processed temporarily and deleted after delivery or another documented event; failed and blocked messages may be retained longer. | Says sending metadata and activity history remain while the domain is active. Backups and a support-ticket deletion process are documented. | Not aligned with strict no-retention under its published standard settings. |
| Resend | Says email and log data are retained for 30 days on free, Pro and Scale plans. | Enterprise offers flexible retention, but zero retention and deletion terms require confirmation. Specific early deletion is limited to the documented data-subject request process. | Standard plans do not meet the goal. Enterprise terms are unknown. |
| Amazon SES | CloudTrail documentation says data events are not logged by default. | This statement covers one logging mechanism; it does not establish SES has zero message, operational, abuse or backup retention. | Unknown. Do not infer no retention from CloudTrail being off. |

## Source links

- Lettermint security and retention: https://lettermint.co/security
- Lettermint short-retention settings: https://lettermint.co/changelog/email-data-retention-period
- Lettermint acceptable use: https://lettermint.co/acceptable-use
- Cyso transactional email FAQ: https://cyso.com/services/transactional-email-service
- Cloudflare Email Service analytics: https://developers.cloudflare.com/email-service/observability/metrics-analytics/
- Cloudflare Email Service domain settings: https://developers.cloudflare.com/email-service/configuration/domains/
- Scaleway transactional email privacy: https://www.scaleway.com/en/docs/transactional-email/reference-content/data-privacy/
- Resend GDPR and retention: https://resend.com/security/gdpr/
- Amazon SES CloudTrail: https://docs.aws.amazon.com/ses/latest/dg/logging-using-cloudtrail.html

## What needs answers before choosing a provider

1. Does the provider permit this specific model: unsolicited individual constituent messages to public offices using a project sender and visitor-supplied Reply-To? What anti-abuse and sender-verification rules apply?
2. Can message bodies, headers, Reply-To addresses, recipient addresses, subjects, IP addresses, delivery events, anti-abuse records and backups be excluded or erased? Identify every field, default, setting, maximum retention and subcontractor.
3. How are queued, rejected, bounced, suppressed and complaint-associated messages treated? Is zero-day deletion immediate on acceptance, on final delivery, or after retries?
4. Can a visitor request deletion of an individual message when the project intentionally keeps no identifying send records? What information would the provider need, and can it locate the message without retaining a linkable identifier?
5. Are optional message previews, open tracking, link tracking, marketing features, webhooks and error payload logging disabled by default and verifiable? Do accounts or providers retain records outside the advertised message-history setting?
6. What plan, approval, sending-domain verification, global recipient coverage, support terms and recurring costs are required? Operational expenses are distinct from project monetization.
7. Which privacy notices and terms must be shown before a visitor sends? Can the provider's terms accommodate independent public-interest communications and deletion commitments?

These are open diligence questions. No provider has been contacted, no contract accepted, and no provider has been selected.

## Implementation state

The local Cloudflare proof of concept is unconfigured and disabled unless explicitly enabled and its bindings and recipient list are present. It is not a provider-neutral implementation and must not be presented as privacy-approved or production-ready. Its allowlist limits direct delivery to configured public office addresses; it is not a worldwide representative directory. An independently reviewed anti-abuse design, delivery testing, retention controls, accessibility and translated consent text remain outstanding.

The existing browser-based email-app draft remains the practical fallback. It keeps the draft in the page and hands it to the user's own email application only when requested; the application and email providers may retain their own records. Neither approach can honestly promise that all copies, downstream logs or public records can be deleted.

## Decision update

The project owner chose Cloudflare after reviewing the documented retention tradeoff and requested the strongest feasible minimization and deletion pathway. The direct sender remains disabled in this draft. It now includes an optional one-time provider reference, page-field clearing after confirmed acceptance, a deletion guide and an explicit operator attestation that email previews are off. The attestation does not verify the Cloudflare dashboard setting. The 31-day event retention and unverified individual deletion capability remain open limitations and must be stated to visitors.
