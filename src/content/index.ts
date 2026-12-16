import type { Message } from '../shared/messages'
import type { PageFacts } from '../shared/types'
import { collectPageFacts, scanScripts } from './collect'

const DEBOUNCE_MS = 500

let exfilCodeHits: string[] = []
let lastSent = ''

function send(): void {
  const facts: PageFacts = { ...collectPageFacts(document, location), exfilCodeHits }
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
