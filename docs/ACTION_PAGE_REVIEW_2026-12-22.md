# Action page translation and accessibility review

Draft review, 22 December 2026. The new three-step action section has draft translations in all 19 non-English language choices, including the privacy and sharing explanations. The translations have not been reviewed by fluent community members. Unsupported language choices use explicitly tagged English; supporting destinations are principally in English. The surrounding page and existing controls have separate translation coverage.

## Checks completed

- Preserved a real ordered list and added an explicit list role for browser/screen-reader combinations that may suppress list semantics when markers are hidden. Visible numbered markers are decorative; list order remains programmatic.
- The landscape is decorative and has empty alternative text; the adjacent text explains the action path. Headings and links remain semantic, keyboard-native elements. The section has a labelled heading.
- The translated section is assigned the language of the displayed text and falls back to English left-to-right where no translation exists, including when an Arabic or Urdu interface is selected. The script restores English when switching languages and no script is required to access the English content.
- Automated checks cover translation key completeness, language switching, English fallback, list role, and decorative image markup. Existing site tests and build run separately.

## Still needed

- Fluent community review of every translation, including inclusive phrasing and privacy terminology; translate linked destination pages.
- Test keyboard navigation and visible focus, screen readers, mobile layouts, zoom/reflow, high contrast and reduced motion in real browsers, including right-to-left interface settings.
- Test with disabled JavaScript and compare color contrast in normal and high-contrast modes. These static checks do not establish WCAG conformance.
