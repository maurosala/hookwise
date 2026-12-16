# Chrome Web Store submission: Hookwise 0.1.0

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole),
section by section. Package: `npm run package` → `release/hookwise-0.1.0.zip`.
Images: `npm run store-assets` → `docs/store/images/`.

## Package

Upload `release/hookwise-0.1.0.zip`.

## Store listing

**Category:** Privacy & Security (if the dashboard does not offer it: Productivity)

**Language:** English (default), plus Italian as an added localized listing.

**Store icon** (128×128, artwork 96×96 with transparent margin): `docs/store/images/store-icon.png`.

**Screenshots** (1280×800): `docs/store/images/screenshot-1-block.png`,
`screenshot-2-banner.png`, `screenshot-3-settings.png`.

**Small promo tile** (440×280): `docs/store/images/promo-small.png`.

**Homepage URL:** https://github.com/maurosala/hookwise

**Support URL:** https://github.com/maurosala/hookwise/issues

### English

Summary (from `public/_locales/en/messages.json`, max 132 characters; not editable in the dashboard):

> Warns you about phishing pages: fake sign-in forms, look-alike domains and password-stealing tricks. Checks run on your device.

Description:

```text
Hookwise warns you before you type your password into a fake sign-in page.

Phishing pages copy the look of Google, Microsoft, Apple, PayPal or Okta logins on domains those companies do not own, often registered a few days earlier, and send what you type straight to the attacker. Hookwise looks for exactly those signs on every page you open:

• A brand name in a domain the brand does not own (googlecloudinvitation.com)
• A sign-in form for a brand on someone else's site
• Forms that send your data to another website
• Code that forwards typed passwords to Telegram bots or Discord webhooks
• Domains registered in the last few days
• Domains with no mail server or with free DNS providers popular with phishing kits

When the evidence is strong, Hookwise blocks the page with a full-screen warning and tells you why. When something is only suspicious, a small banner appears at the top. The warning shows inside the page, so it works even if the Hookwise icon is not pinned to your toolbar.

Optional on-device AI: on sign-in pages the rules cannot settle, Chrome's built-in Gemini Nano model can look at the page and its logo to recognize which brand it imitates. It runs entirely on your computer and is off until you turn it on (it needs a computer that supports Chrome's built-in AI).

Private by design
• No accounts, no analytics, no ads, no servers of ours.
• Pages, addresses, screenshots and what you type never leave your device.
• To check a domain's age and DNS, only the domain name is sent to public registries and DNS resolvers, and only for pages that look like sign-in pages. You can turn this off.

You stay in control: choose how strict Hookwise is, trust the sites you know, and see exactly which signals each page triggered.

Hookwise is open source: https://github.com/maurosala/hookwise
```

### Italiano

Riepilogo (max 132 caratteri; arriva da `public/_locales/it/messages.json`, non si scrive nella dashboard):

> Ti avvisa delle pagine di phishing: login falsi, domini che imitano marchi noti e trucchi per rubare password. Tutto in locale.

Descrizione:

```text
Hookwise ti avvisa prima che tu scriva la password in una pagina di accesso falsa.

Le pagine di phishing copiano l'aspetto dei login di Google, Microsoft, Apple, PayPal o Okta su domini che non appartengono a quelle aziende, spesso registrati pochi giorni prima, e inviano quello che scrivi direttamente a chi attacca. Hookwise cerca proprio questi segnali su ogni pagina che apri:

• Il nome di un marchio in un dominio che non gli appartiene (googlecloudinvitation.com)
• Un modulo di accesso di un marchio su un sito altrui
• Moduli che inviano i tuoi dati a un altro sito
• Codice che inoltra le password a bot Telegram o webhook Discord
• Domini registrati negli ultimi giorni
• Domini senza server di posta o con DNS gratuiti usati spesso dai kit di phishing

Quando gli indizi sono forti, Hookwise blocca la pagina con un avviso a tutto schermo e ti spiega perché. Quando qualcosa è solo sospetto, compare un piccolo avviso in alto. L'avviso appare dentro la pagina, quindi funziona anche se l'icona di Hookwise non è fissata nella barra degli strumenti.

AI sul dispositivo, facoltativa: nelle pagine di accesso che le regole non riescono a classificare, Gemini Nano, il modello integrato in Chrome, può guardare la pagina e il logo per riconoscere quale marchio imita. Funziona interamente sul tuo computer ed è spenta finché non la attivi (richiede un computer compatibile con l'AI integrata di Chrome).

Privacy prima di tutto
• Niente account, statistiche, pubblicità o server nostri.
• Pagine, indirizzi, screenshot e quello che scrivi non lasciano mai il tuo dispositivo.
• Per controllare età e DNS di un dominio viene inviato solo il nome del dominio a registri e resolver DNS pubblici, e solo per pagine che sembrano di accesso. Puoi disattivarlo.

Decidi tu: scegli quanto deve essere severo Hookwise, segna come fidati i siti che conosci e vedi esattamente quali segnali ha trovato ogni pagina.

Hookwise è open source: https://github.com/maurosala/hookwise
```

## Privacy practices

**Single purpose:**

> Hookwise warns users about phishing pages. It analyzes the pages they open for signs of phishing (brand imitation on unofficial domains, new domains, credential exfiltration) and shows a warning inside the page.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Keeps the analysis of each open tab (session storage), caches domain age and DNS results so the same domain is not queried repeatedly (local storage), and saves the user's settings and trusted sites (sync storage). |
| `webRequest` | Observes, without blocking or modifying, requests to Telegram's bot API and Discord webhooks, which phishing kits use to send stolen passwords. Seeing such a request on a sign-in page is a strong phishing signal. |
| `scripting` | Injects Hookwise's own content script into tabs that were already open when the extension was installed or updated, so those tabs are protected without reloading. |
| `offscreen` | Creates a hidden extension page that runs Chrome's built-in Gemini Nano model (the Prompt API is not available in service workers). Used only if the user turns on the optional on-device AI. |
| Host permission `<all_urls>` | Phishing can be on any website, so the content script must analyze every page the user opens. The permission is also needed to observe exfiltration requests with webRequest, to query RDAP registries and DNS-over-HTTPS resolvers, and by `tabs.captureVisibleTab`, which takes the screenshot the on-device AI looks at; Chrome requires `<all_urls>` for that API. |

**Remote code:** No, I am not using remote code. All code is in the package.

**Data usage** (check these boxes):

- [x] **Web history**: the registrable domain of pages that show a sign-in form or a brand name is sent to RDAP registries and DNS-over-HTTPS resolvers to check the domain's age and DNS records. Only the domain, never the full URL; can be turned off in settings.
- [x] **Website content**: page text, form structure and, with the optional AI, a screenshot are analyzed on the device to detect phishing. They are not transmitted.

Leave every other category unchecked (no personally identifiable information, health,
financial, authentication information, personal communications, location or user activity
is collected).

Certify all three statements:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://github.com/maurosala/hookwise/blob/main/PRIVACY.md

## Distribution

- Visibility: Public
- Regions: all

## Notes for the reviewer

Paste into "Test instructions" so the reviewer can see a warning without a live phishing site:

```text
Hookwise has no account and no setup. To see a warning: clone https://github.com/maurosala/hookwise, run "npm install && npm run test:pages", then open http://googletest.localhost:5180/ (blocking warning) and http://shop.localhost:5180/ (no warning). Any real page with a brand name in an unofficial domain and a password field also triggers the banner.
The optional AI is off by default and requires hardware that supports Chrome's built-in Gemini Nano.
```

Because of `<all_urls>` and `webRequest`, expect an in-depth review: it can take longer than
the usual few days.
