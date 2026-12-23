# Release preflight — December 23, 2026

This verifies the local cumulative draft against its **synthetic local** baseline `4ec78e251128c9c3333f8c47eb02123c36fa35df`. It does not establish that GitHub `main`, either public domain, or Cloudflare Pages currently serves this tree.

## Reproducible local result

1. Exported the entire working-tree delta with `git add -N .` and `git diff --binary` to a cumulative patch. Verified `git apply --reverse --check` in the draft working tree.
2. Extracted `git archive HEAD` into a fresh directory. `git apply --check` and `git apply` both succeeded there. The clean extraction had no installed dependencies; source-level `npm test` and `npm run build` succeeded without installing packages.
3. The suite checked 28 pages, no-collection paths, contact and share prototypes, and the disabled-service responses. The build rendered six unverified public office contacts, 17 government records, seven outreach templates, and 31 topics; it wrote `dist/` with 35 page files plus assets.
4. `diff -qr` found no differences between the clean build and the existing working build. `git diff --check` found no whitespace errors.

The patch also contains prototype and disabled-by-default request handlers. These checks do not prove that Cloudflare bindings are absent, that provider retention matches the privacy copy, that historical signup data has been deleted, that public sources remain current, or that translations and accessibility work for people using the site.

## Release gates still open

- In an authenticated checkout, compare the actual GitHub base and production deployment with this baseline before applying the patch. A synthetic local hash is not a GitHub release identifier. Resolve differences intentionally and rerun the checks on the reconciled branch.
- Inspect all 114 changed files, including generated output, routes, security headers and contact source claims. Verify actual Cloudflare environment flags and service bindings so proposed email/review paths remain disabled.
- Run browser-based keyboard, zoom, mobile and assistive-technology testing in a browser-equipped environment. Have fluent speakers review the language drafts, especially links to English-only destinations.
- Inventory Cloudflare and prior providers' logging, historical data, retention and deletion practices before making operational privacy claims.
- Confirm custom domains, rollback procedure and production smoke results after an authorized release. No PR, merge or deployment was performed as part of this preflight.
