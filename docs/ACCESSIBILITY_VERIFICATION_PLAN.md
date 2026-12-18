# Accessibility and language verification plan

Draft, December 18, 2026. This is a plan, not a compliance finding. The available environment has a Chromium launcher but its browser executable is missing, and the Playwright package is not installed. Browser and assistive-technology checks remain unperformed.

## Prepare

Use the exact candidate commit and a representative built deployment. Record browser, operating system, version, viewport, zoom, date, tester, route, result, issue and retest. Recruit disabled testers and compensate where feasible, with a clear scope and accessible ways to participate. Do not claim WCAG conformance from automated checks alone.

## Automated and manual checks

1. Run `npm test`, `npm run build` and `npm run test:a11y` with the required Playwright packages and browser installed. Review all findings, including those below serious/critical severity; the current suite only fails on serious or critical findings.
2. For every public route, use only a keyboard to test skip link, focus visibility and order, navigation, links, all controls, forms, errors and feedback. Check focus is never trapped or obscured.
3. At 200% and 400% zoom and narrow viewports, inspect reflow, scrolling, text spacing, clipping, readable contrast and target sizes. Check contrast with and without image backgrounds and the high-contrast control.
4. With representative screen readers and browsers, check landmarks, headings, link purpose, form labels, validation errors and live messages, toggle state, translated element language and reading order. Test iOS VoiceOver and a desktop screen reader.
5. Test with JavaScript and browser storage disabled, reduced-motion preferences on and off, and temporary network failures. Verify forms return usable and truthful feedback without JavaScript.
6. Change through each interface language on representative pages, including Arabic: check translated coverage, declared language/direction, accessible names, fallback text and restored preferences. Body content remains English. Have fluent reviewers assess translations.
7. Test with affected users, including people using assistive technologies. Make findings, severity, responsible party, target review date, unresolved risks and corrections visible without publishing personal details.

## Future full-page translation

Design a sustainable process for translated routes, language metadata, accessible language selection, right-to-left layout, source-version tracking, human review, correction and updates. Clearly label unavailable or stale translations. Avoid implying that the present interface selector translates articles. Assess the privacy implications of any third-party translation provider before use; do not send page visitors' information to a service without a verified basis and accurate notice.
