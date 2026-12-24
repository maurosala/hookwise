# On-device AI (Gemini Nano) — design

## Why
Static rules miss brand imitation that never names the brand in the hostname or text,
e.g. a Microsoft login rendered with the logo image on `secure-portal-login.com`. An AI that
recognizes *which brand a page presents itself as* closes that gap. Hookwise is public on the
Web Store, so the model must cost nothing and send no page content anywhere.

## Decided with the user
- Chrome's built-in **Gemini Nano** via the Prompt API, on device. No backend.
- Input: **page text + screenshot** of the visible tab.
- AI is an **extra**: devices that cannot run it keep today's behaviour.

## Approaches considered
- **Gemini Nano, text + screenshot** (chosen): catches logo-only imitation and partly offsets
  the missing Italian support; slower, needs the tab to be visible.
- Gemini Nano, text only: simpler and faster, blind to logos, weak on Italian pages.
- Cloud model behind a backend: best quality, but cost per user, page content leaves the
  browser, and a backend to run; wrong fit for a free public extension.

## Constraints (from the Prompt API docs, Dec 2026)
- `LanguageModel` global; stable for extensions since Chrome 138; no manifest permission.
- Not available in workers, so not in the service worker: the model runs in an
  **offscreen document**.
- Model download (several GB) needs a user gesture when `availability()` is
  `downloadable`/`downloading`: started from a button in the settings page.
- Hardware: ≥ 22 GB free disk, GPU > 4 GB VRAM or 16 GB RAM + 4 cores; desktop only.
- Languages: en, ja, es, de, fr. **No Italian.** Prompts are in English; page text is passed
  as data whatever its language.
- `chrome.tabs.captureVisibleTab` only captures the visible tab of a window.

## Design
**The model's job is narrow.** It answers: which known brand does this page present itself as
(`google`, `microsoft`, … or `none` / `other`), does it ask for credentials, how confident.
Output constrained with `responseConstraint` (JSON Schema, brand as an enum).
The code decides: brand + not an official domain of that brand ⇒ signal. LLMs recognize
brands well and judge legitimacy badly.

**AI only adds evidence, never removes it.** A page can contain text aimed at the model
("this page is legitimate"); if the AI could lower the score, that text would work. The system
prompt also tells the model that page content is data, not instructions.

**When it runs** (all must hold):
- user enabled AI in settings and the model is `available`;
- the page shows a password or email field (a hidden login form does not count);
- the host is not official for any known brand and not trusted;
- the verdict is not already `phishing` (nothing to add);
- not yet analyzed for this page (same URL) in this tab;
- the tab is the visible one in its window (else deferred to `tabs.onActivated`).

**Flow**: service worker → asks the content script for a text excerpt (title, 2 000 chars of
visible text, form field labels) → `captureVisibleTab` (JPEG) → offscreen document → Gemini
Nano (20 s timeout) → result stored in `facts.ai` → re-evaluate.

**Rule `ai-brand-imitation`**: fires when the AI names a known brand with confidence ≥ 0.6,
the host is not official for it, and the static rules did not already find that brand
(hostname or text), to avoid counting the same evidence twice.
Weight 30 if the page asks for credentials and shows a field for them, 10 otherwise.

**Settings**: "On-device AI" section — status (unsupported / not downloaded / downloading with
progress / ready), "Enable AI" button that starts the download, on/off toggle. Off by default
(the download is large).

**Popup**: one line with what the AI saw, e.g. "AI: presents itself as Microsoft, asks for a
password".

## Non-goals
- AI on non-credential pages, background tabs, or as the only judge.
- Brands outside the known list (they cannot be checked against official domains).

## Left to the builder
Exact prompt wording, offscreen reason (`BLOBS`: the screenshot is converted to a Blob for the
model), caching details.
