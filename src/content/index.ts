import type { Message, TabMessage } from '../shared/messages'
import type { PageFacts } from '../shared/types'
import { collectPageFacts, scanScripts } from './collect'
import { PageWarning } from './warning'

const warning = new PageWarning()

// The service worker pushes every new verdict; the warning appears even if the icon is unpinned.
chrome.runtime.onMessage.addListener((msg: TabMessage) => {
  if (msg.type === 'verdict') warning.update(msg.verdict)
  return false
})

const DEBOUNCE_MS = 500

let exfilCodeHits: string[] = []
let lastSent = ''

function send(): void {
  const facts: PageFacts = { ...collectPageFacts(document, location), exfilCodeHits }
  warning.setBrandMentions(facts.brandMentions)
  const serialized = JSON.stringify(facts)
  if (serialized === lastSent) return
  lastSent = serialized
  void chrome.runtime.sendMessage({ type: 'page-facts', facts } satisfies Message)
}

let timer: ReturnType<typeof setTimeout> | undefined
function schedule(): void {
  clearTimeout(timer)
  timer = setTimeout(send, DEBOUNCE_MS)
}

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
