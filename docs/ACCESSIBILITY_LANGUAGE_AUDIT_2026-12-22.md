# Accessibility and language review — December 22, 2026

## Update — December 28, 2026

The owner reported that PR #30’s GitHub site checks passed after the shared header contrast fix. That provides automated browser-check evidence for that PR’s checked commit, not for this later follow-up draft or for manual accessibility, assistive-technology, disability-user or language review. The follow-up adds keyboard tests for the outreach page’s accessibility controls and manual-email fallback. Those new browser tests still need to run in an environment with the project’s Playwright dependencies and browser. Provider settings and current live deployment remain unverified.

## Original scope and conclusion

Reviewed the local cumulative draft, not the live deployment. The review covers the three primary pages and the 28 source HTML pages through automated structural checks, a source-level check of form labels and ARIA references, plus targeted inspection of the language selector, phase illustrations, privacy notices and representative/share controls. It is not a complete WCAG conformance audit: no usable Chromium executable or JavaScript Playwright test runner was available, no screen reader or real mobile device was tested, no disabled testers were engaged, and no translations were independently reviewed by fluent speakers. Do not claim WCAG conformance or legal compliance based on these results.

## Standards and jurisdiction

Use W3C WCAG 2.2 Level AA as the design target, including keyboard operation, visible focus, reflow, contrast, meaningful alternatives, labels, errors, language of page and language of parts, and the WCAG 2.2 additions on focus not obscured, dragging, target size and accessible authentication where applicable. Reference: https://www.w3.org/TR/WCAG22/ . Language-of-parts guidance: https://www.w3.org/WAI/WCAG22/Understanding/language-of-parts/ . Applicability of accessibility law depends on actual entity, services, users and jurisdiction; these standards do not establish which laws apply to this project. Seek jurisdiction-specific review when the project's legal and operating status is known. Do not assume US government web rules automatically govern an independent project.

## Findings and status

| Priority | Finding and evidence | Status / next step |
| --- | --- | --- |
| High | Automated source tests and build passed for 28 pages. A Python HTML-parser scan found no missing static `aria-labelledby`, `aria-describedby`, or `aria-controls` ID references and no identified input/select/textarea with an ID lacking an associated label or ARIA name. This is a limited syntactic scan, not an accessible-name or interactive audit. | Retest rendered pages and dynamic controls, including error and asynchronous states. |
| High | `npm run test:a11y` could not run: the command resolved to a Python Playwright CLI without the JS test command. `/usr/bin/chromium --version` failed because its browser binary is missing. | Install the locked JS test dependencies and a functioning browser in a suitable environment, run the suite against the candidate build, inspect all axe results, and retest fixes. |
| High | Keyboard order, focus visibility/obscuring, 200% and 400% zoom, reflow, contrast, reduced motion, touch target size, voice control, screen readers, mobile devices, no-JavaScript behavior and third-party challenges have not been tested in a browser. | Test with NVDA/Firefox or Chrome, VoiceOver/Safari on desktop and iOS, and keyboard-only users; include disabled participants and document unresolved barriers. |
| High | Main-page translations in 19 non-English language options are drafts, not fluent-reviewed. The 49 numbered strings are not all site content: longer sections, supporting pages, phase-image descriptions and downloads include English. No claim of complete coverage of the world's top 20 languages is established; rankings depend on source and counting method. | Obtain independent fluent review of each language and variant, especially privacy, rights, outreach and consent; verify whether each translation matches the current source. Publish coverage and review dates; do not claim certification. |
| High | Translation-draft and partial-coverage notices appear on the three main pages for non-English selections. The notice translations are themselves unreviewed. | Test every option, restore settings, right-to-left display and screen-reader language switching in a browser, including unavailable translations and storage disabled. |
| Medium | The optional share-consent prototype injects English content into main pages that may be shown in other languages. It lacked an explicit language/direction attribute. | Source fixed in this change with `lang=en` and `dir=ltr`; real screen-reader and keyboard verification is outstanding. The share counter remains unavailable. |
| Medium | The three phase images are text-free with English alt text explicitly marked English. Source checks confirm attributes, but cropped views, reflow and accessible reading order are not verified. | Test all three crops on desktop/mobile and RTL layouts; obtain reviewed translations for the alternatives or assess whether they should be decorative in context. |
| Medium | Some site functions require JavaScript; static content and downloadable templates have fallbacks. Optional direct email, share counting and directory review are unconfigured or unavailable. | Verify that unavailable controls are understandable, no keyboard focus is lost, and fallback paths work. Test with simulated failures, never real constituent data. |
| High | The published accessibility contact and correction channels have not been verified as staffed, responsive, confidential or accessible to everyone. | Verify delivery and ownership using a controlled test; publish realistic response expectations and safe alternatives. GitHub issues are public. |

## Test evidence

- `npm test`: passed for the source draft, including structural checks, language-selector label checks and mocked client/server workflows. These do not prove translation quality, visual accessibility or provider behavior.
- `npm run build`: passed and assembled `dist/`.
- `npm run test:a11y`: failed to start the intended JavaScript Playwright runner; no axe or browser results were produced.
- Static parser check described above was performed on all 28 source HTML pages. It does not inspect dynamically inserted controls or recognize every accessible-name technique.

## Release gate

Keep unresolved findings visible. Run the complete browser and human review on the exact release candidate, correct barriers, obtain language review and document decisions and accepted limitations before claiming conformance. Provider-based components and translations must not be represented as verified by the source tests alone. Consult `ACCESSIBILITY_VERIFICATION_PLAN.md`, `TRANSLATION_REVIEW.md`, `LANGUAGE_COVERAGE.json` and the current backlog for detailed follow-up.
