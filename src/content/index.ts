import type { Message, TabMessage } from '../shared/messages'
import type { PageFacts } from '../shared/types'
import { collectPageFacts, extractPageText, scanScripts } from './collect'
import { PageWarning } from './warning'

const DEBOUNCE_MS = 500

// The script can be injected twice in the same page (manifest + injection into tabs that were
// already open). The flag lives in our isolated world, where page scripts cannot set it.
const LOADED = Symbol.for('hookwise.content')
const scope = globalThis as typeof globalThis & { [LOADED]?: true }

if (!scope[LOADED]) {
  scope[LOADED] = true
  start()
}

function start(): void {
  const warning = new PageWarning()
  let exfilCodeHits: string[] = []
  let lastSent = ''

  function send(force = false): void {
    const facts: PageFacts = { ...collectPageFacts(document, location), exfilCodeHits }
    warning.setBrandMentions(facts.brandMentions)
    const serialized = JSON.stringify(facts)
    if (!force && serialized === lastSent) return
    lastSent = serialized
    void chrome.runtime.sendMessage({ type: 'page-facts', facts } satisfies Message)
  }

  let timer: ReturnType<typeof setTimeout> | undefined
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
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['type', 'action'],
  })

  send()
  void scanScripts(document, location).then((hits) => {
    exfilCodeHits = hits
    send()
  })
}
