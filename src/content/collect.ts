import type { PageText } from '../shared/ai'
import { registrableDomain } from '../shared/domain'
import { EXFIL_CODE_PATTERNS } from '../shared/exfil'
import type { PageFacts } from '../shared/types'
import { readBrandMentions } from './brandMentions'
import { EMAIL_SELECTOR, hasVisibleCredentialField, loginBrands, requestedPasswords } from './login'

const MAX_SCRIPTS = 5
const MAX_SCRIPT_BYTES = 2_000_000

/** Reads the DOM only: no network. Runs again every time the page changes. */
export function collectPageFacts(doc: Document, loc: Location): Omit<PageFacts, 'exfilCodeHits'> {
  const pageDomain = registrableDomain(loc.hostname)
  const mentions = readBrandMentions(doc.title, doc.body)
  const passwords = requestedPasswords(doc)

  const externalFormActions = new Set<string>()
  for (const form of doc.querySelectorAll('form')) {
    if (!form.querySelector('input[type=password]')) continue
    const action = new URL(form.getAttribute('action') ?? '', loc.href)
    const actionDomain = registrableDomain(action.hostname)
    if (actionDomain !== pageDomain) externalFormActions.add(actionDomain)
  }

  return {
    url: loc.href,
    hostname: loc.hostname,
    title: doc.title,
    hasPasswordField: doc.querySelector('input[type=password]') !== null,
    hasEmailField: doc.querySelector(EMAIL_SELECTOR) !== null,
    hasVisibleCredentialField: hasVisibleCredentialField(doc),
    asksForPassword: passwords.length > 0,
    loginBrands: loginBrands(doc, passwords, loc.hostname),
    brandMentions: mentions.brands,
    ssoBrands: mentions.ssoBrands,
    paymentBrands: mentions.paymentBrands,
    externalFormActions: [...externalFormActions],
  }
}

/** Text for the AI: title, a slice of the visible text and what the form fields ask for. */
export function extractPageText(doc: Document): PageText {
  const fields = [...doc.querySelectorAll<HTMLInputElement>('input:not([type=hidden]), select, textarea')]
    .map((input) => {
      const label = input.id ? doc.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent : null
      return (label ?? input.getAttribute('aria-label') ?? input.placeholder ?? input.name ?? input.type ?? '').trim()
    })
    .filter(Boolean)
  return {
    title: doc.title,
    text: (doc.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 2000),
    fields: [...new Set(fields)],
  }
}

/**
 * Downloads the page's own scripts (same origin, the browser has them cached)
 * and looks for exfiltration endpoints. Catches SPA kits before any form is shown.
 */
export async function scanScripts(doc: Document, loc: Location): Promise<string[]> {
  const srcs = [...doc.querySelectorAll<HTMLScriptElement>('script[src]')]
    .map((s) => new URL(s.src, loc.href))
    .filter((u) => u.origin === loc.origin)
    .slice(0, MAX_SCRIPTS)

  const inline = [...doc.querySelectorAll('script:not([src])')].map((s) => s.textContent ?? '')
  const external = await Promise.all(
    srcs.map(async (u) => {
      try {
        const res = await fetch(u, { cache: 'force-cache' })
        const body = await res.text()
        return body.length > MAX_SCRIPT_BYTES ? body.slice(0, MAX_SCRIPT_BYTES) : body
      } catch {
        return ''
      }
    }),
  )

  const hits = new Set<string>()
  for (const code of [...inline, ...external]) {
    for (const pattern of EXFIL_CODE_PATTERNS) {
      const match = code.match(pattern)
      if (match) hits.add(match[0].toLowerCase())
    }
  }
  return [...hits]
}
