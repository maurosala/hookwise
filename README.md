<p align="center">
  <img src="docs/store/images/readme-banner.png" width="440" alt="Hookwise: spots fake sign-in pages before you type a password">
</p>

# Hookwise

Chrome extension (Manifest V3, TypeScript) that warns you about phishing pages, with a
full-page block or a banner shown inside the page. Static heuristics run on every page;
for sign-in pages they cannot settle, Chrome's on-device Gemini Nano can recognize which
brand the page imitates (optional, off by default).

## Develop

```bash
npm install
npm run dev      # Vite + CRXJS with hot reload, output in dist/
npm test
npm run build
```

Load it in Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/`.

## Try it on local test pages

```bash
npm run test:pages
```

| URL | Imitates | Expected |
|---|---|---|
| http://googletest.localhost:5180/ | the googlecloudinvitation.com kit: brand in hostname, SPA shell, fake captcha, late login form, Telegram endpoint in code | `!` score 80; 130 after the captcha; 180 after "Simulate exfiltration request" |
| http://shop.localhost:5180/ | an ordinary shop login | no badge, score 0 |
| http://portal.localhost:5180/ | a login whose brand is only in the logo | score 0 without AI; with AI enabled, `ai-brand-imitation` +30 (suspicious) |

The kit page is inert: the form is never submitted. The simulate button sends one empty
request to Telegram with a fake token, only so `webRequest` sees it. Domain age never fires
locally (`.localhost` has no RDAP server).

## How it works

| Part | Path | Does |
|---|---|---|
| Content script | `src/content/` | Reads the DOM (password fields, brand mentions, form targets), re-checks on every DOM change, scans same-origin scripts for exfiltration endpoints |
| Service worker | `src/background/` | Keeps per-tab facts, observes requests to Telegram/Discord webhooks, looks up domain age via RDAP, scores, sets the badge |
| Rules | `src/rules/` | One file per rule: `(facts) => Signal \| null`. Score ≥ 30 suspicious, ≥ 60 phishing |
| Lookups | `src/lookup/` | RDAP (WHOIS over HTTPS, 24 h cache) and DNS-over-HTTPS for NS/MX (Cloudflare, Google fallback, 6 h cache) |
| Popup | `src/popup/` | Verdict and the signals behind it, "Trust this site" (two clicks), link to settings |
| AI | `src/shared/ai.ts`, `src/background/ai.ts`, `src/offscreen/` | Gemini Nano (Chrome Prompt API, on device) on ambiguous login pages: text + screenshot → which known brand the page imitates. Runs in an offscreen document; only adds evidence. Off until enabled in settings |
| Options | `src/options/` | Sensitivity (thresholds), RDAP on/off, trusted sites. Stored in `chrome.storage.sync` |

Icons: edit `assets/icon.svg`, then `npm run icons` to regenerate `public/icons/*.png` (committed).

## Adding a rule

1. Write `src/rules/myRule.ts` exporting a `Rule`.
2. Add it to `RULES` in `src/rules/index.ts`. Thresholds live in `src/shared/settings.ts`.
3. Add a test in `test/rules.test.ts`, ideally with a fixture from a real page.

## Release

```bash
npm run package        # build + release/hookwise-<version>.zip, the file to upload
npm run store-assets   # store screenshots and promo tile in docs/store/images/
```

Pushing a version tag publishes automatically: a GitHub Action tests, builds, uploads to the
Chrome Web Store and submits for review. One-time setup:
[docs/store/ci-publishing.md](docs/store/ci-publishing.md).

Stop `npm run dev` first: the package script refuses a dev build. Everything to paste into the
Chrome Web Store dashboard (descriptions in English and Italian, permission justifications,
data disclosures) is in [docs/store/listing.md](docs/store/listing.md).

## Privacy

Full policy: [PRIVACY.md](PRIVACY.md).


RDAP and DoH lookups send the domain (never the full URL) to the registry and to
the DNS resolver, and only for pages that already show a login form or a brand
name in the hostname. Both can be turned off in the settings.

## License

[MIT](LICENSE)
