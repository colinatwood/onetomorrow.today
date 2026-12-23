# OneTomorrow draft: review and release handoff

Prepared December 21, 2026. This is a handoff for the cumulative local draft, not proof that it has been published. The website owner intends to update the site when ready. No release is authorized by this document.

## What is in the draft

The draft includes the five-horizon roadmap and backlog, transparency and AGE decision materials, representative directory and Maine pathway, seven outreach templates, a limited government-action tracker, and accessibility and language drafts. It retires the old signup endpoint without reading submissions. The optional direct-email and directory-review services are separate, disabled-by-default proposals. They are not demonstrated production services. No mailing list is provided.

## Reconcile before applying

1. In an authenticated repository checkout, identify the actual current production branch and commit, working-tree changes and Cloudflare Pages production deployment. Keep existing work intact. The local patch was generated from a synthetic local baseline described as “baseline after PR 29”; its local commit ID is not necessarily present on GitHub. Do not assume that current `main` or the deployed version matches it.
2. Create a review branch from the actual production branch. Save the latest cumulative patch outside the repository. Run `git apply --check /absolute/path/to/latest-cumulative.patch` before applying it. If the check fails, inspect and reconcile the affected files deliberately; do not force-apply. A passing check establishes applicability, not complete equivalence, safety or deployment readiness.
3. Inspect the whole diff, new files, build output, retired routes, security headers, accessibility and privacy wording, generated assets and external links. Confirm current provider configuration and operational ownership. The code and simulated provider tests cannot verify those settings.

## Validate in a preview

- Install dependencies using the repository lockfile. Run `npm test` and `npm run build`; run Playwright and axe where a working browser is installed. Test navigation, keyboard, screen readers, zoom, mobile, language fallbacks and no-JavaScript behavior with appropriate reviewers. Automated checks do not establish accessibility.
- Check the five-horizon status page, transparency page, directory filtering, Maine ambiguity guidance, outreach templates, review worksheets, privacy and deletion notices, and the disabled-service messages. Verify external sources separately. The current translations are drafts and not fully reviewed.
- Confirm actual Cloudflare Pages build command and output directory, production branch, custom-domain status, headers and redirect behavior. This repository intends `npm run build` and `dist`, but account settings must be inspected. Confirm rollback and who can perform it.
- Inventory actual logging, rate limits, security, email-provider retention, historic data, backups, deletion and access. Avoid recording visitor message bodies. Verify project contact and response capacity. Update public statements to match evidence.
- Keep optional direct sending and directory reviews disabled until their separate setup and validation in `DIRECT_SENDING_SETUP.md` and `DIRECTORY_REVIEW_SETUP.md` are complete, including controlled test resources, abuse and cost limits, provider privacy settings, responsible operators and accessible error handling. The review queue does not automatically notify an AI or maintainer. Do not use real constituents or send messages to representatives as test data.

## When the owner requests release

Open a reviewable PR against the verified branch, wait for required checks and resolve review findings. Confirm before merging that the actual repository and hosting settings match the intended release. Record the deployed commit, build, domain and review limitations. Run the production smoke check only after deployment and from a trusted environment; bot protection may block automated requests. `npm run test:live` checks pages and headers; `VERIFY_CONTENT=1` additionally compares listed assets, but neither proves privacy, accessibility or live service operation. Test both hostnames separately if both are intended to work.

A rollback must use the verified hosting or repository procedure and must be checked afterward. Rolling back code does not erase messages, logs or backups already processed.

## Current limits

Local automated checks and the build have passed for the draft. Browser/assistive-technology testing, production settings, actual deployment, old data, translation quality, maintainers and budgets remain unverified. The latest cumulative patch is an alternative delivery artifact, not a statement that a PR has been created or the site updated.
