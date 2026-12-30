# Accessibility and language verification plan

Draft, updated December 21, 2026. This is a plan, not a compliance finding. Automated checks and mocked control tests do not replace tests in an operating browser. Browser and assistive-technology checks for the current cumulative draft remain unperformed.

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
8. On the representative finder, test that review privacy and status descriptions are announced, unavailable features provide understandable feedback, missing send fields receive focus, and controls remain usable after a failed request. With JavaScript disabled, confirm controls do not appear operable and downloadable templates remain available. Do not use real visitor data or contact an actual office when testing.

## Future full-page translation

Design a sustainable process for translated routes, language metadata, accessible language selection, right-to-left layout, source-version tracking, human review, correction and updates. Clearly label unavailable or stale translations. Avoid implying that the present interface selector translates articles. Assess the privacy implications of any third-party translation provider before use; do not send page visitors' information to a service without a verified basis and accurate notice.

## December 29 selected-state checkpoint

The PR #45 baseline did not provide persistent underlines for the selected display toggles or topic filters. The current navigation marker on the dark layout was painted as a background-only pseudo-element. System forced-colors mode can remove the distinction between those author-defined colors. The next candidate versions the shared stylesheet instead of replacing the immutable header-v2 asset. Pressed display and topic controls now have a non-color underline in both palettes; current navigation uses a real underline in forced colors. Native keyboard focus, disabled no-script controls and ARIA state remain unchanged. Chromium tests exercise normal and forced-color emulation, actual keyboard changes, topic results and current navigation at 320px. Emulation does not substitute for Windows High Contrast, real browser/OS and assistive-technology review. See [CSS Color Adjustment](https://www.w3.org/TR/css-color-adjust-1/) and [WCAG use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color).

## December 29 mobile masthead revision

Owner supplied an iPhone view in which the logo, horizons, transparency/share and accessibility ran across four rows. Preserve all destinations, but place brand/share/menu on the first row and Today/Tomorrow/Future in the second, with a native disclosure menu for transparency, language, display preferences and policies. Use stroke-based SVG icons with text alternatives (not emoji), retain 44px hit targets, locale labels, non-color selected states, disabled no-script controls and a visible live share result. Escape closes the menu and restores focus, interacting outside closes it; no-script menu remains usable by native summary. All 29 pages use a new immutable header-v4 asset; v3 is retained. The hero uses tighter responsive sizing, unchanged mission text and a full-width action. Test 320/375/430 widths, larger text, RTL, forced colors, no-script and keyboard menu. Chromium emulation and visual screenshots do not substitute for real iPhone/Safari or assisted-device checks.
