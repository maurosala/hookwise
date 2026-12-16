# In-page warning — design

**Why.** Users who unpin the extension never see the toolbar badge, so a detected phishing
page goes unnoticed. The warning must appear inside the page, independent of the icon.

**Decided with the user**
- `phishing`: blocking full-page overlay (Safe Browsing style). "Back to safety" is the
  primary action, "Continue anyway" is small and secondary.
- `suspicious`: non-blocking top banner with signal details.
- `safe` / trusted: nothing.

**Approaches considered**
- In-page overlay from the content script (chosen): works whether or not the icon is pinned,
  covers the form before the user types.
- Redirect the tab to an extension warning page: robust against the page, but the verdict often
  arrives after the page has loaded (RDAP, script scan), and "continue" means reloading the kit.
- System notifications: easy to ignore, need an extra permission, do not cover the form.

**My calls**
- Overlay lives in a closed Shadow DOM on a host element attached to `<html>`, with inline
  `!important` styles; a MutationObserver re-attaches it if the page removes or restyles it.
  While blocking, `<body>` gets `inert` so Tab cannot reach the form behind.
- "Continue anyway" and closing the banner last for the current page visit only, kept in the
  content script's isolated world (the page cannot set them). Dismissing the banner does not
  suppress a later phishing overlay.
- The background pushes each new verdict to the tab (`chrome.tabs.sendMessage`).
  "Back to safety" goes back in history, or opens a new tab page if there is no history.
- Welcome page on install: explains the warnings and, if `chrome.action.getUserSettings()`
  reports the icon is not on the toolbar, shows how to pin it. Chrome does not allow pinning
  programmatically.
- UI text in English, like the popup (localization later with `chrome.i18n`).

**Non-goals**: being unremovable by a page written specifically against Hookwise.
