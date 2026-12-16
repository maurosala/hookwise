# Hookwise

Chrome extension (Manifest V3, TypeScript) that detects phishing pages.
First pass: static heuristics. Later: an AI model for the ambiguous cases.

## Develop

```bash
npm install
npm run dev      # Vite + CRXJS with hot reload, output in dist/
npm test
npm run build
```

Load it in Chrome: `chrome://extensions` → Developer mode → Load unpacked → `dist/`.

## How it works

| Part | Path | Does |
|---|---|---|
| Content script | `src/content/` | Reads the DOM (password fields, brand mentions, form targets), re-checks on every DOM change, scans same-origin scripts for exfiltration endpoints |
| Service worker | `src/background/` | Keeps per-tab facts, observes requests to Telegram/Discord webhooks, looks up domain age via RDAP, scores, sets the badge |
| Rules | `src/rules/` | One file per rule: `(facts) => Signal \| null`. Score ≥ 30 suspicious, ≥ 60 phishing |
| Lookups | `src/lookup/` | RDAP (WHOIS over HTTPS) with a 24 h cache |
| Popup | `src/popup/` | Verdict and the signals behind it |

## Adding a rule

1. Write `src/rules/myRule.ts` exporting a `Rule`.
2. Add it to `RULES` in `src/rules/index.ts`.
3. Add a test in `test/rules.test.ts`, ideally with a fixture from a real page.

## Privacy

The RDAP lookup sends the domain (never the full URL) to the registry, and only
for pages that already show a login form or a brand name in the hostname.
