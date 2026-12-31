import { titleNamesSite } from '../shared/domain'
import { normalizeSpace, readBrandMentions } from './brandMentions'

export const EMAIL_SELECTOR = [
  'input[type=email]',
  'input[autocomplete=username]',
  'input[autocomplete=email]',
  // The usual spellings rather than [name*=email i], which happy-dom (tests) cannot parse.
  'input[name*=email]',
  'input[name*=Email]',
  'input[name*=EMAIL]',
].join(',')

/** Inside a login form, any text field can be the user name (Microsoft calls it "loginfmt"). */
const USERNAME_SELECTOR = `input[type=text],input:not([type]),${EMAIL_SELECTOR}`

const DIALOG_SELECTOR = 'dialog, [role=dialog], [role=alertdialog], [aria-modal=true]'
/** Parts of a site that carry its login on every page, whatever the page is about. */
const SITE_CHROME_SELECTOR = 'header, footer, nav, aside, [role=banner], [role=contentinfo], [role=navigation], [role=complementary]'

/** The block around a login: heading, fields, help links. */
const CARD_LIMITS = { chars: 600, links: 6 }
/**
 * A page that is little more than a login. Measured on 31 Dec 2026: the sign-in pages of Google,
 * Microsoft, Apple and PayPal have 93 to 1,033 characters (Google's language menu included) and
 * up to 39 links; the login page of a shop (tecnoprice.it) has 1,696 and 217, a product page
 * several thousand.
 */
const BARE_LOGIN_LIMITS = { chars: 1_500, links: 60 }
/** Text outside the header, menu or footer that holds the login: more than this is a site. */
const MAX_CHARS_OUTSIDE_CHROME = 100

export function hasVisibleCredentialField(doc: Document): boolean {
  return hasVisibleInput(doc, `input[type=password],${EMAIL_SELECTOR}`)
}

/**
 * Password fields the page asks for: on screen, or in the second step of a login whose user name
 * is on screen. A login form hidden as a whole does not count, nor does an email field of another
 * form (newsletter).
 */
export function requestedPasswords(doc: Document): HTMLInputElement[] {
  return [...doc.querySelectorAll<HTMLInputElement>('input[type=password]')].filter(
    (password) =>
      isVisible(password) ||
      (password.form ? hasVisibleInput(password.form, USERNAME_SELECTOR) : hasVisibleInput(doc, EMAIL_SELECTOR)),
  )
}

/**
 * Brands the page asks a password in the name of. Naming a brand somewhere is not enough: shops
 * and news sites do, and have a login too. The brand must be in the block of the login itself, or
 * on a page that is little more than a login, where phishing kits put it anywhere. Not even there
 * when the title presents the page under the name of its own site: a brand away from the login is
 * then what the site talks about ("your Apple reseller").
 */
export function loginBrands(doc: Document, passwords: HTMLInputElement[], hostname: string): string[] {
  if (passwords.length === 0) return []
  const isBare = !titleNamesSite(doc.title, hostname) && fits(doc.body, BARE_LOGIN_LIMITS)
  // What to read, each element once: the title counts only on a bare login page.
  const blocks = new Map<HTMLElement, string>()
  for (const password of passwords) {
    const dialog = password.closest<HTMLElement>(DIALOG_SELECTOR)
    if (dialog) {
      // Behind a dialog there is the site's content: only the title can still name the login.
      blocks.set(dialog, isBare ? doc.title : '')
    } else if (isBare && !isInSiteChrome(password, doc.body)) {
      blocks.set(doc.body, doc.title)
    } else {
      const card = loginCard(password)
      if (card) blocks.set(card, '')
    }
  }
  return [...new Set([...blocks].flatMap(([block, title]) => readBrandMentions(title, block).brands))]
}

/** The login is in the header, menu or footer of a page that has something else to say. */
function isInSiteChrome(password: HTMLElement, body: HTMLElement): boolean {
  const chrome = password.closest<HTMLElement>(SITE_CHROME_SELECTOR)
  return chrome !== null && textLength(body) - textLength(chrome) > MAX_CHARS_OUTSIDE_CHROME
}

/** The largest block around the field that is still about the login. */
function loginCard(password: HTMLElement): HTMLElement | null {
  let card: HTMLElement | null = null
  for (let el = password.parentElement; el; el = el.parentElement) {
    // innerText of a hidden element is its hidden text too: start from what is on screen.
    if (!el.checkVisibility()) continue
    if (el.matches(`body, ${SITE_CHROME_SELECTOR}`) || !fits(el, CARD_LIMITS)) break
    card = el
    if (el.matches('main, article')) break
  }
  return card
}

function fits(el: HTMLElement, limits: { chars: number; links: number }): boolean {
  return el.querySelectorAll('a[href]').length <= limits.links && textLength(el) <= limits.chars
}

const textLength = (el: HTMLElement): number => normalizeSpace(el.innerText).trim().length

function hasVisibleInput(root: ParentNode, selector: string): boolean {
  return [...root.querySelectorAll<HTMLInputElement>(selector)].some(isVisible)
}

function isVisible(input: HTMLInputElement): boolean {
  return input.type !== 'hidden' && input.checkVisibility({ visibilityProperty: true })
}
