# Hookwise privacy policy

Effective date: 16 December 2026

Hookwise is a Chrome extension that warns you when a web page looks like phishing. It is
built so that what you browse stays on your computer. This policy explains exactly what the
extension looks at, what leaves your device, and what it stores.

## In short

- Hookwise has no servers, no accounts, no analytics and no ads.
- Pages are analyzed on your device. The full address of a page, its content and screenshots
  never leave your computer.
- To check how old a domain is and how its DNS is set up, Hookwise sends **only the domain
  name** (for example `example.com`) to public internet services, and only for pages that
  look like a sign-in page or carry a brand name in their address. You can turn this off.
- Nothing is sold or shared with anyone for any other purpose.

## What Hookwise looks at on your device

On every website you open, the extension reads, locally:

- the page address and its domain;
- whether the page has password or email fields, and where its forms send data;
- brand names in the page title and visible text;
- the page's own scripts, downloaded from the same website, to spot code that sends typed
  passwords to messaging services (a common phishing technique);
- network requests the page makes to Telegram's bot API or Discord webhooks, observed (never
  blocked or changed) for the same reason.

If you turn on the optional on-device AI, then on sign-in pages the rules cannot settle,
Hookwise also passes the page's visible text and a screenshot of the visible tab to Gemini
Nano, the AI model built into Chrome. The model runs entirely on your computer: the text and
the screenshot are not sent anywhere and are discarded after the analysis. Only the result
(which brand the page imitates, and how sure the model is) is kept, with the page's analysis.

## What leaves your device

Only for pages that show a sign-in form or a brand name in their address, and only for
public domains (never for local or intranet names), Hookwise sends the page's registrable
domain name, never the full address, to:

- **Domain registries, through RDAP**, to learn when the domain was registered. The registry
  is chosen from the public list published by IANA (`data.iana.org`), which Hookwise
  downloads first.
- **A DNS-over-HTTPS resolver** to read the domain's name servers and mail records:
  Cloudflare (`cloudflare-dns.com`), or Google (`dns.google`) if Cloudflare does not answer.

These services receive the domain name and your IP address, as with any web request, and
handle them under their own privacy policies. Each check can be turned off in Hookwise's
settings ("Online lookups"); the rest of the protection keeps working without them.

When you choose to enable the on-device AI, Chrome downloads the Gemini Nano model from
Google. That download is made by Chrome, under Google's terms; Hookwise only asks Chrome to
start it.

## What Hookwise stores

- **The analysis of open tabs** (the facts listed above and the resulting verdict), in
  Chrome's session storage. It is deleted when you leave the page, close the tab or close
  Chrome.
- **Results of domain checks** (registration date, name servers, mail records), in the
  extension's local storage, so the same domain is not checked again for 6 to 24 hours. These records
  contain domain names only.
- **Your settings** (sensitivity, which checks are on, sites you chose to trust), in
  Chrome's sync storage. If you use Chrome sync, Google syncs them across your devices.

Uninstalling the extension deletes all of it.

## What Hookwise does not do

- It does not collect, sell or transfer your data to anyone, and it does not use it for
  advertising, credit decisions or any purpose other than warning you about phishing.
- It does not read or store what you type into forms.
- It does not load or run code from the internet: all its code ships with the extension.

## Changes and contact

If this policy changes, the new version is published at
<https://github.com/maurosala/hookwise/blob/main/PRIVACY.md> with a new effective date, and
the history of every change is visible in the repository.

Questions or concerns: open an issue at <https://github.com/maurosala/hookwise/issues>.
