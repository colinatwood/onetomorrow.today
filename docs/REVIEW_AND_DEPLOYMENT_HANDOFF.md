# Historical handoff — superseded

This document describes the earlier reply-form version. The current draft retires the form and endpoint. Do not use this historical handoff as current deployment instructions.

# OneTomorrow website review and deployment handoff

Draft prepared December 18, 2026. The supplied source archive identifies base commit `7277fc76135149c9e477f692638a5ccdabefa807`. The remote branch and actual hosting configuration have not been verified. The complete cumulative review ZIP and patch are alternatives for reviewing the same work; the patch is relative to the supplied archive, not to any later remote changes.

## What this change contains

- A simpler homepage, Start here pathway, existing-response comparison, community conversation guide, proposed AI accountability and shared-benefits commitments, and a decision worksheet.
- Clearer governance, status, privacy and accessibility language, with unverified claims identified as such.
- A reply-only contact form: email and affirmative permission for one reply; no newsletter subscription. The email provider accepting a request is not proof of inbox delivery. Existing project-side analytics are disabled; host and provider logs may still exist.
- Planning documents for transparency, privacy features and accessibility verification. Weekly updates, full-page translation, aggregate location/visit analytics and verified deletion operations are not implemented.

## Review against the real repository

1. Identify the actual repository, the production branch, current HEAD, existing deployment trigger and any open work. Do not assume the archive equals current production. Retrieve the current branch through a normal authenticated GitHub session with certificate verification enabled; do not share passwords or tokens.
2. Create a separate review branch from the current production branch. Compare its history with base commit `7277fc76135149c9e477f692638a5ccdabefa807`; if the commit is unavailable or history differs, compare source files carefully. Preserve intervening work.
3. Save the cumulative patch outside the repository and run `git apply --check /absolute/path/to/OneTomorrow_Website_Changes_v15.patch` from the review branch. A passing check only means the patch applies cleanly; it does not prove the branch is equivalent to the original base or that the result is safe. If it fails or upstream changes overlap, reconcile changes deliberately; do not force-apply or replace the remote branch with the ZIP.
4. Apply only after review of compatibility; inspect `git diff` and untracked files, including changes to contact behavior, `_redirects`, sitemap, configuration and privacy statements. Confirm new route links and that `/start-here` replacing the older redirect is intended. Review the actual provider configuration and content claims with the owner.
5. Prepare a reviewable pull request or equivalent; do not merge into an automatically deployed branch until the checks and review below are complete and the publisher is ready.

## Verification before a release decision

- Run `npm ci`, `npm test`, `npm run build`, and `npx playwright install --with-deps chromium` followed by `npm run test:a11y` in an appropriate environment. The existing browser suite fails only on serious/critical axe findings: inspect all findings. Complete the manual tests in `docs/ACCESSIBILITY_VERIFICATION_PLAN.md`, including keyboard, screen readers, zoom, language and tests with disabled people.
- Test all new routes and internal links in the real preview, including `/start-here`, `/responses`, `/conversation`, `/shared-benefits`, `/decision-guide`, `/governance`, `/privacy` and `/accessibility`. Confirm actual redirect behavior and no JavaScript operation.
- Use a non-production inbox and sandbox credentials to test valid and invalid reply requests, origin handling, provider rejection, timeouts and no-JavaScript feedback. Do not use real visitor addresses. A successful provider response does not confirm a message reached the inbox. Verify Cloudflare Pages functions are deployed with the build output and that `RESEND_API_KEY`, `JOIN_FROM` and `JOIN_TO` are configured as appropriate, without exposing secrets.
- Inventory all hosting, email and security providers, their actual logs, data flows, retention, backups, location, access and deletion capabilities; verify the public privacy notice against that evidence. Inspect both code and provider settings, including any historical analytics or existing data. Determine who handles access and deletion requests. Disable any feature whose public commitments cannot be met.
- Check the real Cloudflare build command and output directory, preview behavior, production domain and rollback procedure. The source repository says the intended output is `dist`; actual deployment settings are unknown. Review CSP, headers and third-party requests in the preview. No traffic or impact measurement should be enabled without addressing the privacy gates in `docs/PRIVACY_FUTURE_FEATURE_GATES.md`.
- Verify funding, roles, correction/contact capacity and public claims before representing them as established. Record unresolved review findings, independent criticism, decisions and accessibility limitations.

## Release and rollback

After the authorized publisher decides the reviewed changes are ready, follow the repository's actual release procedure. Record the before and after commits and the deployment ID. Check the live routes and privacy, contact and accessibility behavior using test data. Monitor for errors without collecting unnecessary personal data. If a release fails or causes a serious regression, use the verified hosting rollback procedure or revert the relevant commit; verify the prior version returns. A rollback does not automatically remove emails, logs or other records already processed, so handle those separately under verified provider procedures.

## Current evidence

For the supplied archive and local draft, `npm test`, `npm run build`, ZIP integrity and `git apply --check` passed. Browser/axe and manual accessibility checks were not run: the available environment lacks the necessary installed Playwright dependencies and Chromium executable. The live site, real provider settings and current repository have not been verified by this handoff.
