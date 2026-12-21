# OneTomorrow Website

A static site for the OneTomorrow civic movement. The primary pathway is Why change, What we can do, and Where we’re going. This version has no sign-up or reply form; the former join endpoint returns 410 without reading submissions. Existing emails, provider logs and backups require separate handling.

## Pages

| Path | File | Purpose |
| --- | --- | --- |
| `/` | `index.html` | Why change: the public case |
| `/direction` | `direction.html` | Shared direction and adaptive planning |
| `/start-here` | `start-here.html` | Learn, find decision makers, and choose a first step |
| `/decision-guide` | `decision-guide.html` | Compare a decision and its effects |
| `/shared-benefits` | `shared-benefits.html` | Proposed AI accountability and shared benefits |
| `/conversation` | `conversation.html` | Guide to an inclusive community conversation |
| `/responses` | `responses.html` | Compare current approaches and accountability |
| `/today` | `today.html` | Global economic shift in the age of AGI |
| `/tomorrow` | `tomorrow.html` | Entity consideration, agency, and cybernetics |
| `/future` | `future.html` | Ark creation and space exploration |
| `/topics` | `topics.html` | Searchable topic registry across all horizons |
| `/status` | `status.html` | Public workstream status, owners, dependencies, and review dates |
| `/governance` | `governance.html` | Editorial decisions, evidence labels, conflicts, and corrections |
| `/why` | `why.html` | The case for renewal |
| `/plan` | `plan.html` | The charter and implementation timetable |
| `/learn` | `learn.html` | Cognitive sovereignty roadmap |
| `/join` | `join.html` | Participation without a sign-up form |
| `/news` | `news.html` | Source-linked news highlights |
| `/privacy` | `privacy.html` | Privacy notice |
| `/terms` | `terms.html` | Terms of use |
| `/accessibility` | `accessibility.html` | Accessibility statement |

Removed pages redirect via `_redirects` so existing inbound links do not strand
visitors. Internal links are root-relative and extensionless (`/why`, not
`why.html`) so no navigation takes a redirect hop.

## Three-horizon architecture

OneTomorrow is one shared project with three connected planning horizons:

- **Today** owns the economic and institutional transition into the age of AGI.
- **Tomorrow / Entity** owns artificial agency, cybernetics, biotechnology,
  neural and wearable interfaces, augmentation, and voluntary human–AI
  symbiosis.
- **Future / Ark** owns spacecraft, mission architecture, habitats, protection,
  closed-loop life support, crew health requirements, and exploration.

The horizons help organize related work within the same project. Their proposals
remain open to review, and speculative concepts are not established capabilities.

### Today economic transition

`today.html` explains the proposed transition from existing national economic
systems toward sustainable services, transparent institutions, and cooperation
across borders. The [architecture and prioritized delivery backlog](docs/TODAY_ECONOMIC_TRANSITION.md)
define funding, rights, physical capacity, environmental measures, adoption
gates, and failure recovery. Pilot partners, funding, and operating services
remain work to establish; the page distinguishes proposals from delivered results.

## Domain

Production domain: https://onetomorrow.today

## Local development

```sh
npm start          # serve the site at http://localhost:3000
npm test           # structural, link, metadata and asset-budget checks
```

`npm test` is a real gate, and CI runs it on every pull request: it fails on
broken internal links, missing or duplicate IDs, skipped heading levels,
images without dimensions, invalid JSON-LD, sitemap entries with no page
behind them, and assets over budget. It has no dependencies, so it runs from
a bare checkout.

CI also builds the deployable directory and runs axe against every public page
in Chromium. Production can be verified independently with `npm run test:live`,
which checks every canonical route and its security headers. It deliberately
does not run from GitHub-hosted runners because Cloudflare's bot protection can
challenge those shared IP addresses and create a false deployment failure. Run
the browser checks locally with:

```sh
npx playwright install chromium
npm run build
npm run test:a11y
```

## Deployment

The site deploys to Cloudflare Pages through the GitHub integration — pushes to
`main` publish automatically. The intended production configuration runs
`npm run build` and serves `dist/`.

### Keeping repository files off the site

Pages serves whatever directory it is pointed at. Pointed at the repository
root — the current setting — it also serves `README.md`, `package.json` and
`tools/`. Nothing in them is private (the repository is public), so this is
untidiness rather than exposure.

Two things that look like they should fix it do not, both confirmed against a
preview deployment:

- **`.assetsignore` is ignored.** It is a Workers Static Assets feature. With
  the file in place those paths still returned 200, and `.assetsignore` was
  itself served.
- **A `_redirects` rule cannot mask an existing file.** A static asset always
  wins. `/README.md` mapped to a 404 rule still returned 200. (`/index.html`
  redirecting to `/` is Cloudflare's own built-in behaviour, not a rule in
  `_redirects` — `/privacy.html` → `/privacy` happens the same way with no
  rule behind it.)

The mechanism that does work is a build output directory:

```sh
npm run build   # assembles dist/ with only the site's own files
```

To switch it on, set these in **Pages → Settings → Builds**:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |

`functions/` stays at the repository root either way; Pages compiles it from
there regardless of the output directory. `tools/build.js` fails the build if
anything that should not ship reaches the output, and CI runs it on every pull
request. Until the dashboard settings change, deployments continue to serve the
repository root exactly as they do now.

### Retired reply endpoint

The former `/api/join` endpoint returns HTTP 410 without reading submissions. No email provider is needed for the website. Verify the actual deployed routes and separately account for old submissions, provider logs and backups. Existing credentials should be reviewed and revoked through the provider only after confirming they are not required elsewhere.

## Public contribution workflow

Guided GitHub forms accept practical proposals, corrections, accessibility
barriers, and evidence for status changes. The public governance page links to
each form. GitHub issues are public; do not post private or personal information. See
`CONTRIBUTING.md` for the nontechnical entry points and pull request checklist.

## Topic registry and search visibility

`data/topics.json` is the source of truth for the topic index. `npm run build`
renders accessible static cards into `topics.html`, so every topic remains
available without JavaScript. Search adds branch and work-status filters,
one-character typo tolerance, match highlighting, related topics, and URL
parameters that can be shared.

After a material information-architecture release, submit
`https://onetomorrow.today/sitemap.xml` in Google Search Console and Bing
Webmaster Tools and request a recrawl of `/`, `/today`, `/tomorrow`, `/future`,
`/topics`, `/status`, and `/governance`. This requires the domain owner's
verified webmaster account and cannot be completed by a repository deployment.

## Privacy-conscious measurement

The client no longer sends the previous page, outbound-link, join-success or
performance metrics. The legacy `/api/metrics` POST handler returns an empty
response without reading or logging the body, including for cached clients.
This does not disable infrastructure or provider logs and does not delete old
events. No replacement visitor statistics have been implemented. Verify actual
hosting, retention and deletion behavior before updating privacy claims.

## Images

```sh
npm run optimize:images
```

`tools/optimize-images.js` resizes the hero images and rebuilds the logo set,
emitting WebP alongside JPEG. The heroes ship as CSS `background-image` and are
therefore the LCP resource on every page, so they carry a 450 KB per-file
budget that `npm test` enforces.

The script is idempotent: an image already inside its budget is skipped, so
repeated runs do not re-encode and degrade the output. Pass `--force` to
rebuild anyway. Re-encoding always runs from the committed file, and the
full-resolution originals remain in git history at commit `524e62a`.

## Design system

`styles.css` is a token-driven system. Change the tokens on `:root`, not the
component rules.

**Type.** Source Serif 4 for display (headings, brand, definition terms) and
Inter for body and UI. Both are self-hosted variable fonts in `assets/fonts/`.

Self-hosting is deliberate and should stay that way: the privacy notice
promises no third-party fonts, and the CSP allows `font-src 'self'` only.
Linking Google Fonts would make the privacy notice false and be blocked by the
CSP. The serif is the single-axis (weight only) build — the two-axis version
with optical sizing was 122 KB against 51 KB for no visible gain.

Both fonts are preloaded in every page head, since they are otherwise
discovered only after the CSS parses and the headline is the LCP element.

**Colour.** A dark base with one accent. Gold (`--gold`) is the only accent
that carries meaning: eyebrows, current nav, primary buttons, list markers,
emphasis rules. Teal and sky are supporting only. Surfaces are translucent
(`--surface`) so the Earth imagery reads through as atmosphere rather than
being covered by opaque cards.

**Layout.** `--page` sets the container, `--measure` (68ch) caps prose line
length. Panel headings are capped tighter at 26ch. The spacing scale runs
`--s1` to `--s7`; use it rather than ad-hoc margins.

**Chrome.** The header is a sticky full-width glass bar and the footer sits in
normal flow at the end of the document. Both were previously fixed floating
pills, which covered content on scroll and required a `padding-bottom` hack on
`body`. `scroll-padding-top` on `html` keeps anchored headings clear of the
sticky header.

## Features

- Sticky navigation and an accessibility footer on every page
- Page-specific Earth-from-space backgrounds, rendered as a viewport-fixed
  layer rather than `background-attachment: fixed`
- Keyboard-friendly navigation with a skip link as the first tab stop
- Larger text, high contrast, and reduce-motion controls, plus automatic
  support for the OS `prefers-reduced-motion` setting
- Language selector covering navigation and accessibility controls

### On the language selector

The translations cover the navigation and accessibility chrome only; page
content is English. `lang` and `dir` are therefore set on the translated
elements, never on `<html>` — tagging the document would make a screen reader
read English prose in the selected language's voice and flip the layout to RTL
around left-to-right content. A stored choice is restored on return visits;
`navigator.language` is deliberately not used to guess.

The selector is explicitly labelled as an interface-language control. Do not
describe the site as fully translated until a native speaker has translated
and reviewed each page. A new language should ship as dedicated static pages
with `hreflang` links and translated metadata, not as machine-translated text
silently substituted into the English document.

## Image sources

Earth background images are stored locally in `assets/` and credited to public
NASA sources:

- NASA/JPL-Caltech Earth view: https://www.jpl.nasa.gov/images/pia18033-earth/
- NASA Blue Marble Eastern Hemisphere: https://science.nasa.gov/resource/blue-marble-eastern-hemisphere/
- NASA SVS Black Marble imagery: https://svs.gsfc.nasa.gov/30876/
- NASA Earth Observatory Apollo 8 Earth view: https://earthobservatory.nasa.gov/images/36019/earth-viewed-by-apollo-8

## Before launch

1. Verify hosting, deployed routes, historical records, retention and deletion processes; correct the privacy notice using evidence.
2. Test keyboard, screen-reader, zoom, mobile and translation behavior with affected users; browser/axe checks have not been completed in this environment.
3. Review the three-page message with people affected by AI change, including critics, and adapt it based on their feedback.
