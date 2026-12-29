# First-visit and participation QA — December 28, 2026 (ET)

## Observed issue and design response

After consolidated PR #31, the homepage offered meaningful educational material but the header and long introductory paragraph pushed the primary invitation below a short phone viewport. Start Here's hero button jumped to role examples, bypassing the practical three-step action guide. Direction's button was labeled “Today” but jumped to the full multi-horizon direction section. All are usability issues, not evidence that visitors failed to understand the project.

A local Chromium 153.0.8010.0 test at 667 px viewport height, English, normal text, recorded the primary-action bottom edge and header height. After adjustments (same viewport):

| Width | Homepage primary action bottom before → after | Header height before → after |
| --- | --- | --- |
| 320px | 749 → 479px | 224 → 188px |
| 375px | 723 → 431px | 224 → 140px |
| 430px | 640 → 402px | 168 → 111px |

The full existing translated mission paragraph is retained. Its first sentence is shown above the invitation; remaining sentences appear immediately afterward, along with the no-signup/donation/personal-details reassurance. All 20 draft locales are derived from their existing strings, not newly translated or replaced. Document description remains the full existing mission. The new versioned styles preserve the preexisting brand, visible header labels, keyboard order, and 44px minimum tested control targets. Small-screen layout wraps naturally in translated/large-text settings. Start Here's primary action uses the existing localized “Take action” text and targets the focusable three-step heading; role examples remain on the page. Direction's action names its destination. Older assets remain present for compatibility and current build inventory includes the new versioned files; the script URL is versioned to ensure fresh clients use the matching rendering behavior.

## Test scope

Four additional browser regressions verify short phone viewports and header targets, lossless 20-locale mission splitting and metadata, a keyboard-only first-action → steps → representative finder path with zero POST requests, and no-JavaScript reading/navigation. No real recipient, submission, tracking or account used. The full local suite passed: 80 browser checks (76 previous plus four new), zero failed or skipped; source tests, SQLite simulation and 88-file build isolation/13 redirects passed. The local alternate same-major Chromium runtime was used; exact pinned-browser CI and preview are still required. Manual real-device screen-reader and fluent language review remain open; automated tests do not establish accessibility compliance or actual user comprehension.

`READER_CHECK.md` now includes an optional five-task study with no names, contacts, recordings, or real sends. No human participants have been recruited or tested. This remains one bounded first-visit usability improvement; the longer-term governance, privacy and evidence validation gates remain intact.
