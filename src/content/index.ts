import type { Message, TabMessage } from '../shared/messages'
import type { PageFacts } from '../shared/types'
import { collectPageFacts, extractPageText, scanScripts } from './collect'
import { claimPage, isAlive, sendSafely } from './guard'
import { PageWarning } from './warning'

const DEBOUNCE_MS = 500

if (claimPage(globalThis, chrome.runtime)) start()

function start(): void {
  const runtime = chrome.runtime
  const warning = new PageWarning()
  let exfilCodeHits: string[] = []
  let lastSent = ''
  let observer: MutationObserver | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  /**
   * After an extension reload this instance is orphaned: it can no longer talk to the extension.
   * Remove its warning and stop observing, so the newly injected instance takes over cleanly.
   */
  function stopIfOrphaned(): boolean {
    if (isAlive(runtime)) return false
    observer?.disconnect()
    removeEventListener('focusin', schedule)
    clearTimeout(timer)
    warning.dispose()
    return true
  }

  function send(force = false): void {
    if (stopIfOrphaned()) return
    const facts: PageFacts = { ...collectPageFacts(document, location), exfilCodeHits }
    warning.setBrandMentions(facts.loginBrands.length > 0 ? facts.loginBrands : facts.brandMentions)
    const serialized = JSON.stringify(facts)
    if (!force && serialized === lastSent) return
    lastSent = serialized
    sendSafely({ type: 'page-facts', facts } satisfies Message)
  }

  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(send, DEBOUNCE_MS)
  }

  chrome.runtime.onMessage.addListener((msg: TabMessage, _sender, sendResponse) => {
    // The service worker pushes every new verdict; the warning appears even if the icon is unpinned.
    if (msg.type === 'verdict') warning.update(msg.verdict)
    // The popup found no state for this tab (e.g. it was cleared on a navigation we did not see).
    if (msg.type === 'rescan') send(true)
    // The service worker is about to ask Gemini Nano about this page.
    if (msg.type === 'get-text') sendResponse(extractPageText(document))
    return false
  })

  // Back/forward cache restores the page without re-running this script, while the service
  // worker has already cleared the tab state on the new navigation: report again.
  addEventListener('pageshow', (e) => {
    if (e.persisted) send(true)
  })

  // Phishing kits built as SPAs render the login form late (often after a fake captcha):
  // re-check whenever the DOM changes.
  // The new instance's own warning also lands here, which lets an orphaned instance notice and stop.
  observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['type', 'action'],
  })

  // A login form shown by a style change alone does not reach the observer: check again when
  // the user enters a field.
  addEventListener('focusin', schedule)

  send()
  void scanScripts(document, location).then((hits) => {
    exfilCodeHits = hits
    send()
  })
}
