# Handoff: Hookwise

Briefing for an AI coding agent (or a person) picking this project up on a new machine.
Read this first, then README.md. State as of 31 December 2026, tag `0.1.6`.

## What it is

Hookwise is a public Chrome extension (Manifest V3, TypeScript) that warns users about
phishing pages. Static rules score every page; Chrome's on-device Gemini Nano, if the user
turns it on, looks at ambiguous sign-in pages to recognize which brand they imitate. Strong
evidence shows a full-page blocking warning inside the page; weaker evidence a top banner.

- Repo: https://github.com/maurosala/hookwise (public, MIT)
- Owner: Mauro Sala. **Talks in Italian: reply in Italian**; code, comments, commits and
  docs in the repo are in English.
- Origin: built after analyzing googlecloudinvitation.com, a real adversary-in-the-middle kit
  that sends stolen credentials to a Telegram bot. It is the reference case in tests.

## Current state

- **Chrome Web Store:** **0.1.5** (tag `0.1.5`, commit b218e25) is live (checked on
  2026-12-31); **0.1.6** (tag `0.1.6`, commit d12c773) was submitted for review on the same
  day. The owner has the
  developer account and handles the listing in the dashboard. Expect in-depth reviews
  because of `<all_urls>` and `webRequest`. If one is rejected, the email names the policy;
  fixes are usually in the listing texts (docs/store/listing.md), not code.
- **main**: 127 tests pass.
- **In 0.1.1** (changes since 0.1.0):
  - `sendSafely`: no more "Extension context invalidated" errors from orphaned content
    scripts (seen on Gmail; covered by tests, not reproduced in Chrome);
  - single sign-on phrases ("Log in with Google") no longer count as brand mentions
    (false positive on whimsical.com/login; verified in Chrome);
  - buttons whose label is only a provider name ("Google") are SSO too (duckoid.com);
  - when the password field is in a modal dialog, the brand is searched only in the dialog
    and the page title (duckoid.com: a note about Google Cloud behind the login dialog;
    together with the previous item, verified in Chrome);
  - closed tabs: the badge and "Back to safety" ignore "No tab with id" when the user
    closes the tab before the verdict arrives (covered by tests; not reproduced in Chrome);
  - app store names ("Google Play", "Apple Store", "App Store") no longer count as brand
    mentions (false positive on a Zucchetti HR login that links to its mobile app; verified
    in Chrome).
- **In 0.1.2** (changes since 0.1.1):
  - the "protected by reCAPTCHA and the Google Privacy Policy" footer notice no longer
    counts as a brand mention (false positive on militaria.pl; patterns checked on the live
    page, rebuilt extension not yet tried in Chrome).
- **In 0.1.3** (changes since 0.1.2):
  - the AI runs, and calls a page a sign-in page (+30), only when a password or email field
    is visible (`PageFacts.hasVisibleCredentialField`); the prompt ignores payment method
    logos (false positive on a reservation.phi-hotels.com purchase confirmation, reported as
    a PayPal sign-in; covered by tests, not reproduced with Gemini Nano).
- **In 0.1.4** (changes since 0.1.3):
  - payment phrases and lists ("Pay with PayPal", "Visa, Mastercard, PayPal") no longer count
    as brand mentions, and the AI adds at most +10 for a brand named that way (false positive
    on mediaworld.it/it/checkout/login: footer list plus a hidden password field; the text of
    the live page is a test, rebuilt extension not yet tried in Chrome).
- **In 0.1.5** (changes since 0.1.4):
  - SSO phrases are recognized as nouns too ("L'accesso con Google", "Anmeldung mit
    Microsoft") and with a list of providers ("Sign in with Facebook, Google or Apple"): false
    positive on tacti.club, whose text is a test; rebuilt extension not yet tried in Chrome.
- **In 0.1.6** (changes since 0.1.5):
  - `credential-form-on-brand` needs a password field on screen, or a visible user name in the
    same login form (`PageFacts.asksForPassword`): false positive on tecnoprice.it, an Apple
    reseller whose login panel is closed. Checked on the live page's DOM; rebuilt extension not
    yet tried in Chrome.
- **Not released yet** (goes into 0.1.7):
  - `credential-form-on-brand` counts only brands that belong to the login (`PageFacts.loginBrands`,
    see "The brand must belong to the login" below) instead of any brand on the page: false
    positive on b2beurodiscountshop.it, an Apple reseller whose closed login menu is transparent
    and off screen, which `checkVisibility()` reports as visible. Designed and reviewed with
    Codex; the compiled detector was run on live pages in headless Chrome, the rebuilt extension
    not yet tried in Chrome;
  - a short page whose title names its own site ("Il mio account | GiustoPc" on giustopc.com)
    is not searched for brands away from the login (`titleNamesSite`): false positive on that
    Apple reseller's account page, 1,251 characters long;
  - a page that never stops changing (countdown, carousel) is checked at least every 1.5 s:
    each change used to postpone the check, so a login added late was never seen
    (`src/content/debounce.ts`).
- **Automatic publishing works.** The one-time setup (Google Cloud project
  `hookwise-release`, Workload Identity Federation, service account linked in the dashboard,
  4 GitHub repository variables) is done; the runs for 0.1.1 to 0.1.6 passed every step.
  `CWS_REPLACE_PENDING` is not set, so a tag pushed while a version is still in review fails
  at the upload step (the GitHub release is already created by then).
- **Verified in real Chrome by the owner:** badge and score on the kit page, blocking
  warning and banner, popup rescan, AI on the logo-only test page (recognizes Microsoft),
  no false positive on Microsoft Defender Safe Links (`*.static.microsoft`).

## Setup on a new machine

```bash
git clone https://github.com/maurosala/hookwise.git && cd hookwise
npm install                # Node 24 was used
npm test                   # vitest, 127 tests
npm run dev                # Vite + CRXJS, writes a dev build to dist/
```

Load `dist/` in `chrome://extensions` (Developer mode → Load unpacked). Local test pages:
`npm run test:pages`, then http://googletest.localhost:5180/ (phishing kit, blocked),
http://shop.localhost:5180/ (benign, nothing), http://portal.localhost:5180/ (brand only in
the logo: score 0 without AI, AI adds +30).

## Rules for working here

- **Never run `npm run build` (or `npm run package`) while `npm run dev` is running.** Both
  write `dist/`; a production build deletes the dev loader files and breaks the extension the
  owner has loaded. To check a build, use a scratch dir:
  `npx vite build --outDir /tmp/hookwise-build --emptyOutDir`.
- **Git tags are bare SemVer:** `0.1.1`, never `v0.1.1` (owner's global rule).
- **Commit or push only when the owner asks.** The owner usually asks for separate commits per
  logical change; when two changes touch the same file, split them properly. Commit messages:
  Conventional Commits, body explains why.
- Write a failing test first for bug fixes; the suite runs with happy-dom.
- On the owner's work machine a team hook rejects any equality check on a variable called
  "mode" (it targets build-mode branching). That is why such variables are named `view`
  (e.g. `WarningView`). Keep the naming.

## Architecture

| Area | Files | Notes |
|---|---|---|
| Manifest | `src/manifest.config.ts` | permissions: storage, webRequest, scripting, offscreen; host `<all_urls>` (needed by `captureVisibleTab`). Description localized in `public/_locales/{en,it}` (≤132 chars) |
| Content script | `src/content/` | `collect.ts` gathers PageFacts and page text; `scanScripts` reads same-origin scripts for exfil code; `warning.ts` is the closed Shadow DOM overlay; `decide.ts` picks block/banner/none; `guard.ts` prevents double injection but lets a new instance replace an orphaned one; `sendSafely` sends to the extension without ever throwing |
| Service worker | `src/background/` | `index.ts` wires messages, lookups, webRequest observer, AI; `state.ts` per-tab state in `chrome.storage.session` with a per-tab queue; `badge.ts` |
| Rules | `src/rules/` | `(facts) => Signal \| null`, weights summed; thresholds per sensitivity (relaxed 40/80, normal 30/60, strict 20/45) in `src/shared/settings.ts` |
| Lookups | `src/lookup/` | RDAP via IANA bootstrap (domain age), DNS-over-HTTPS (Cloudflare, Google fallback) for NS/MX; cached in `chrome.storage.local`. Only for public (ICANN) hosts that show a login form or a brand in the hostname |
| AI | `src/shared/ai.ts`, `src/background/ai.ts`, `src/offscreen/` | Gemini Nano via the Prompt API (`LanguageModel`), run in an offscreen document. Input: page text + JPEG of the visible tab, scaled to 768 px. Output constrained by JSON Schema: `logo` description first, then `brand` from a closed list. Rule `ai-brand-imitation` (+30 with credentials, +10 without), adds evidence only |
| Single sign-on | `src/shared/sso.ts`, `src/content/brandMentions.ts` | `splitSsoMentions` removes "Sign in with X" / "Continue with X" / "Accedi con X" / "L'accesso con X, Y e Z" (en, it, es, fr, de) and the labels of provider buttons (`ssoButtonBrand`: a button, not a link, whose label is a brand plus at most two words) from the page text before brand detection; the brand goes to `PageFacts.ssoBrands`, which `credential-form-on-brand` and `ai-brand-imitation` ignore |
| Brand of the login | `src/content/login.ts`, `src/content/brandMentions.ts` | `loginBrands`: brands in the dialog or block around the password field (up to 600 characters, 6 links), or anywhere on a page that is little more than a login (up to 1,500 characters, 60 links) whose title does not name its own site (`titleNamesSite` in `src/shared/domain.ts`). `readBrandMentions` is the text pipeline (reCAPTCHA, SSO, payments, app stores). `PageFacts.brandMentions` is page-wide and only caps `ai-brand-imitation` at +10 |
| App store names | `src/shared/appStores.ts` | `withoutAppStoreNames` blanks Google Play, Play Store, App Store, Apple Store, Microsoft Store and AppGallery out of the page text before brand detection (in brandMentions.ts, after the SSO split) |
| Payment methods | `src/shared/payments.ts` | `splitPaymentMentions` removes payment phrases (en, it, es, fr, de) and lists of payment methods from the page text before brand detection (in brandMentions.ts, after the SSO split); the brand goes to `PageFacts.paymentBrands`, which caps `ai-brand-imitation` at +10. The title is kept on its own line so a list cannot swallow it |
| Brands | `src/shared/brands.ts` | google, microsoft, okta, apple, paypal: keywords, official domains, brand TLDs (`.microsoft`, `.google`…), logo description for the AI |
| UI pages | `src/popup/`, `src/options/`, `src/welcome/` | popup shows verdict, signals, AI line, trust button; options: sensitivity, lookups, on-device AI (download needs a user click), trusted sites |
| Release | `scripts/package.mjs`, `scripts/store-assets.mjs`, `docs/store/` | `npm run package` → `release/hookwise-<version>.zip`; `npm run store-assets` → screenshots, promo tile, store icon and the README banner (`readme-banner.png`: the promo tile at 2x with rounded corners, shown at 440 px at the top of README.md) via headless Chrome (macOS Chrome path; override with `CHROME=`). If the icon or tagline changes, rerun it and commit the PNGs |
| Publishing CI | `.github/workflows/release.yml`, `scripts/cws-publish.mjs`, `docs/store/ci-publishing.md` | On a bare SemVer tag: tag = package.json check, tests, package, GitHub release with the zip, upload + submit through Chrome Web Store API v2. Auth: `google-github-actions/auth` with Workload Identity Federation (no stored keys), restricted to this repo's tags. Config in repository **variables**: `GCP_WIF_PROVIDER`, `CWS_SERVICE_ACCOUNT`, `CWS_PUBLISHER_ID`, `CWS_EXTENSION_ID`, optional `CWS_REPLACE_PENDING`. Job runs in the `chrome-web-store` environment (add a required reviewer there for a manual gate) |
| Design docs | `docs/superpowers/specs/` | in-page warning, Gemini Nano AI |

## Hard-won lessons (do not re-learn them)

- **Offscreen document:** `chrome.offscreen.createDocument()` resolves before the page's
  module script registers its listener; the first message gets "Receiving end does not
  exist". `toOffscreen()` retries briefly on exactly that error.
- **Prompt API:** not available in service workers (hence offscreen). Model download must
  start from a user gesture (options page button). Supported languages en/ja/es/de/fr only:
  options declare `en`, page text of any language is still passed as data. Images are
  squeezed to 768×768, so we downscale keeping the aspect ratio.
- **Extension reload leaves orphaned content scripts** in open tabs, in the same isolated
  world as the newly injected one. A plain "already loaded" flag blocked the new instance;
  `guard.ts` stores a liveness check (`chrome.runtime.id`) instead. Even then
  `chrome.runtime.sendMessage` can throw "Extension context invalidated" (synchronously, or
  as a rejection mid-call): every content-side message goes through `sendSafely`.
- **Tabs open before install/update get no content script:** `injectIntoOpenTabs()` on
  `onInstalled`; popup triggers a rescan when it finds no state.
- **AI errors are stored and shown in the popup** ("AI: did not run (step: error)") and logged
  as `[hookwise]` in the service worker console. Use that first when the AI "does nothing".
- **Local/intranet hosts** (`.localhost`, `.test`, `.corp`, IPs) skip RDAP/DNS and DNS rules;
  otherwise `nxdomain` fires on every intranet site and leaks internal names.
- **Headless Chrome screenshots** need a throwaway `--user-data-dir`, async spawn (a sync
  spawn blocks the in-process Vite server), no HMR, and `--force-prefers-reduced-motion`.
- **Chrome Web Store API:** v1.1 was retired in October 2026; use v2
  (`chromewebstore.googleapis.com`, `publishers/{publisherId}/items/{itemId}`). Upload body
  is the raw zip; poll `:fetchStatus` (`lastAsyncUploadState`) while `IN_PROGRESS`; then
  `:publish`. v2 cannot create items or change visibility, and only one service account can
  be linked per publisher.
- **Single sign-on buttons are not imitation.** Almost every SaaS login says "Sign in with
  Google/Microsoft/Apple". Counting that as a brand mention flagged legitimate sites
  (whimsical.com). Filter it in two places: before brand detection, and in the AI rule plus
  prompt, or the model flags the button's logo instead. Pages naming the brand elsewhere
  ("Sign in - Google Accounts") must still be flagged.
- **The brand must belong to the login.** "A password field and a brand somewhere on the page"
  describes every shop and news site; hiding rules and visibility checks only moved the false
  positives around. Do not add checks on how a login is styled. The limits come from real pages
  (measures in `login.ts`): the sign-in pages of the brands have up to 1,033 characters and 39
  links, a shop's login page 1,696 and 217. Bare brand-name *links* keep counting on a bare
  login page (copied footers).
- **Links to the site's own app name Google and Apple.** "Available on Google Play and the
  App Store" sits next to many legitimate logins (banks, HR portals): store names are
  removed before brand detection, like SSO phrases.
- **Service worker tab calls can outlive the tab:** lookups take seconds, so badge,
  navigation and messaging calls must tolerate "No tab with id".
- happy-dom (tests) rejects the case-insensitive attribute selector flag (`[name*=email i]`):
  spell the cases out.
- Warning typography sits on the `.ui` class, not `:host`, because the host carries inline
  `all: initial !important`.

## Known limits and ideas (none started)

- `loginBrands` misses a brand named only in the title, or far from the login, of a page above
  1,500 characters; padding a kit with text does that. Domain, exfiltration and AI rules remain.
- `loginBrands` still flags a short page (under 1,500 characters) that names a brand and shows a
  login, when its title does not name the site as a separate part ("Login" alone).
- A kit that puts the name of its own domain in the title ("Sign in | example") is caught by
  `loginBrands` only if the brand is next to the login.
- A login form revealed by a style change alone is noticed only when the user enters a field,
  plus the 500 ms debounce.
- A shop that names PayPal outside a payment phrase or list (a lone "PayPal" radio label, a
  help text) and shows a password field can still get `credential-form-on-brand` (+30). A fake checkout that says only "Pay with PayPal" loses it.
- The AI can misname the brand (it once took the Microsoft four squares for Google; the
  logo-first prompt fixed that case). Not measured on real phishing at scale.
- Brand list is small (5). Grow it from real reports; each brand needs keywords, official
  domains, brand TLDs and a logo description.
- UI is English only; `chrome.i18n` localization (Italian first) would extend the
  `_locales` already used for the description.
- Welcome page and popup do not yet share the modern style of the in-page warning.
- False-positive tuning on real browsing; an "Official URL" needs a domain verified in
  Google Search Console (currently none).

## Releasing an update

1. Bump the version: `npm version X.Y.Z --no-git-tag-version` (package.json and lockfile).
2. If a permission or data flow changed, update `PRIVACY.md`, `docs/store/listing.md` and the
   README privacy section.
3. Commit, tag with the bare version (`git tag -a 0.1.1 -m ...`), push branch and tag, when
   the owner asks.
4. The tag push runs `.github/workflows/release.yml`: tests, build, GitHub release with the
   zip, upload to the Chrome Web Store (API v2, keyless Workload Identity Federation) and
   submission for review. Setup and failure cases: `docs/store/ci-publishing.md`. Follow the
   run with `gh run watch`; the publish step prints the store's answer (`PENDING_REVIEW`).
