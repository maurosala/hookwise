import type { PageText } from '../shared/ai'
import { withoutAppStoreNames } from '../shared/appStores'
import { brandsInText, registrableDomain } from '../shared/domain'
import { EXFIL_CODE_PATTERNS } from '../shared/exfil'
import { splitPaymentMentions } from '../shared/payments'
import { stripRecaptchaNotice } from '../shared/recaptcha'
import { splitSsoMentions } from '../shared/sso'
import type { PageFacts } from '../shared/types'

const TEXT_SAMPLE = 5_000
const MAX_SCRIPTS = 5
const MAX_SCRIPT_BYTES = 2_000_000

const EMAIL_SELECTOR = [
  'input[type=email]',
  'input[autocomplete=username]',
  'input[autocomplete=email]',
  // Spelled out rather than [name*=email i]: same match in Chrome, and happy-dom (tests) parses it.
  'input[name*=email]',
  'input[name*=Email]',
  'input[name*=EMAIL]',
].join(',')

/** Inside a login form, any text field can be the user name (Microsoft calls it "loginfmt"). */
const USERNAME_SELECTOR = `input[type=text],input:not([type]),${EMAIL_SELECTOR}`

/** Reads the DOM only: no network. Runs again every time the page changes. */
export function collectPageFacts(doc: Document, loc: Location): Omit<PageFacts, 'exfilCodeHits'> {
  const pageDomain = registrableDomain(loc.hostname)
  const scope = brandScope(doc)
  // Before the cut, which could otherwise leave half a notice ending in "Google".
  const sample = stripRecaptchaNotice(scope?.innerText ?? '').slice(0, TEXT_SAMPLE)
  // Whitespace normalized like the button labels, so a label found here can be removed from it.
  // The line break keeps the title apart from the lists of payment methods in the body.
  const text = [doc.title, sample].map((part) => part.replace(/\s+/g, ' ')).join('\n')
  const sso = splitSsoMentions(text, scope ? buttonLabels(scope) : [])
  const payments = splitPaymentMentions(sso.text)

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
    asksForPassword: asksForPassword(doc),
    brandMentions: brandsInText(withoutAppStoreNames(payments.text)).map((b) => b.id),
    ssoBrands: sso.ssoBrands,
    paymentBrands: payments.paymentBrands,
    externalFormActions: [...externalFormActions],
  }
}

function hasVisibleCredentialField(doc: Document): boolean {
  return hasVisibleInput(doc, `input[type=password],${EMAIL_SELECTOR}`)
}

/**
 * A password field on screen, or the first step of a login that shows it later: the user name
 * is visible, the password next to it is not yet. A login form hidden as a whole does not count
 * (the closed account panel of a shop), nor does an email field of another form (newsletter).
 */
function asksForPassword(doc: Document): boolean {
  return [...doc.querySelectorAll<HTMLInputElement>('input[type=password]')].some(
    (password) =>
      isVisible(password) ||
      (password.form ? hasVisibleInput(password.form, USERNAME_SELECTOR) : hasVisibleInput(doc, EMAIL_SELECTOR)),
  )
}

function hasVisibleInput(root: ParentNode, selector: string): boolean {
  return [...root.querySelectorAll<HTMLInputElement>(selector)].some(isVisible)
}

function isVisible(input: HTMLInputElement): boolean {
  return input.type !== 'hidden' && input.checkVisibility({ visibilityProperty: true })
}

/**
 * Where to look for the brand a page presents itself as. A password field inside a modal
 * dialog: the dialog only, because the page behind it is the site's content (notes, posts,
 * articles) and may name any brand. Otherwise the whole body: full-page phishing kits put the
 * brand anywhere (header, card, footer).
 */
function brandScope(doc: Document): HTMLElement | null {
  const dialog = doc
    .querySelector('input[type=password]')
    ?.closest<HTMLElement>('dialog, [role=dialog], [role=alertdialog], [aria-modal=true]')
  return dialog ?? doc.body
}

/** Visible labels of buttons, with the same whitespace as body.innerText, for SSO detection. */
function buttonLabels(root: ParentNode): string[] {
  return [...root.querySelectorAll<HTMLElement>('button, [role=button], input[type=button], input[type=submit]')]
    .map((el) => (el instanceof HTMLInputElement ? el.value : el.innerText).replace(/\s+/g, ' ').trim())
    .filter((label) => label.length > 0 && label.length <= 40)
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
