// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'
import { aiBrandImitation } from '../src/rules/aiBrandImitation'
import { SYSTEM_PROMPT } from '../src/shared/ai'
import { splitSsoMentions } from '../src/shared/sso'

/** Page facts of real markup, as the content script would collect them. */
function factsOf(url: string, title: string, body: string) {
  document.title = title
  document.body.innerHTML = body
  return { ...collectPageFacts(document, new URL(url) as unknown as Location), exfilCodeHits: [] }
}

// Trimmed from https://whimsical.com/login (17 Dec 2026): email/password plus Google SSO.
const WHIMSICAL = `
  <a href="/support">Contact support</a> <a href="/signup">Sign up</a>
  <h1>Welcome back!</h1>
  <button>Log in with Google</button> <span>or</span> <span>Email</span>
  <form id="login-email" method="POST">
    <input id="email" type="email" autocomplete="username">
    <input id="password" type="password" autocomplete="current-password">
    <button>Log in</button>
  </form>`

// Trimmed from the duckoid.com account dialog (17 Dec 2026): SSO buttons carry only the
// provider name, next to an icon that is itself a letter.
const DUCKOID = `
  <h2>Account</h2>
  <p>Sign in to sync</p>
  <p>Your notes stay on this device for free. Sign in to sync them end-to-end encrypted across devices.</p>
  <button><span class="icon">G</span>
    Google</button>
  <button><svg></svg> GitHub</button>
  <span>or</span>
  <input type="email" placeholder="Email"> <input type="password" placeholder="Password">
  <button>Continue with email</button>`

// Trimmed from https://tacti.club/ (30 Dec 2026): a note names the providers again, as a noun
// phrase ("L'accesso con…") and in a list.
const TACTI = `
  <button>Accedi con Google</button> <button>Facebook</button> <button>Twitter</button>
  <span>OPPURE CON EMAIL</span>
  <form><input type="email"><input type="password"><button>Accedi o registrati</button></form>
  <p>L'accesso con Google, Facebook e Twitter apre una finestra pop-up: assicurati che il browser non la blocchi.</p>`

describe('single sign-on buttons', () => {
  it('does not take a note about the providers as imitation', () => {
    const page = factsOf('https://tacti.club/', 'Home — Tacti.Club', TACTI)
    expect(page.brandMentions).toEqual([])
    expect(page.ssoBrands).toEqual(['google'])
    expect(evaluate({ page, network: { exfilRequests: [] } }).level).toBe('safe')
  })

  it('recognizes noun phrases and lists of providers', () => {
    for (const [text, brands] of [
      ['Login con Google', ['google']],
      ['La registrazione tramite Apple', ['apple']],
      ['Inicio de sesión con Google', ['google']],
      ['Die Anmeldung mit Microsoft', ['microsoft']],
      ['Google sign-in is not available: use sign-in with Apple', ['apple']],
      ['Sign in with Facebook, Google or Apple', ['google', 'apple']],
      ['Accedi con Google o con Apple', ['google', 'apple']],
    ] as const) {
      const { ssoBrands } = splitSsoMentions(text)
      expect([...ssoBrands].sort(), text).toEqual([...brands].sort())
    }
    expect(splitSsoMentions('Sign in with Facebook, Google or Apple').text).not.toMatch(/google|apple/i)
  })

  it('keeps a brand that follows the list of providers', () => {
    for (const text of ['Accesso con Google, Facebook. Microsoft OneDrive', 'Sign in with Google Microsoft Office']) {
      expect(splitSsoMentions(text).text, text).toMatch(/microsoft/i)
    }
  })

  it('recognizes a button that only names the provider', () => {
    const page = factsOf('https://duckoid.com/', 'Duckoid', DUCKOID)
    expect(page.brandMentions).toEqual([])
    expect(page.ssoBrands).toEqual(['google'])
    expect(evaluate({ page, network: { exfilRequests: [] } }).level).toBe('safe')
  })

  it('ignores what the page behind a login dialog says about a brand', () => {
    const page = factsOf(
      'https://duckoid.com/',
      'Duckoid',
      `<main><h1>GCP</h1><p>Check the Google Cloud console before enabling the endpoint.</p></main>
       <div class="modal-overlay"><div role="dialog" aria-modal="true">${DUCKOID}</div></div>`,
    )
    expect(page.brandMentions).toEqual([])
    expect(evaluate({ page, network: { exfilRequests: [] } }).level).toBe('safe')
  })

  it('still reads the brand inside a login dialog', () => {
    const page = factsOf(
      'https://shared-docs-view.com/',
      'Document',
      `<main><p>Quarterly report.pdf</p></main>
       <div role="dialog" aria-modal="true"><h2>Sign in with your Microsoft account to view</h2><p>Microsoft OneDrive</p><input type="password"></div>`,
    )
    expect(page.brandMentions).toEqual(['microsoft'])
  })

  it('still counts a brand-only link, as in a copied footer', () => {
    const page = factsOf('https://secure-login-portal.com/', 'Sign in', '<input type="password"><footer><a href="#">Microsoft</a></footer>')
    expect(page.brandMentions).toEqual(['microsoft'])
  })

  it('does not take a long button label that names a brand as SSO', () => {
    const page = factsOf('https://secure-login-portal.com/', 'Sign in', '<input type="password"><button>Verify your Microsoft account now to keep access</button>')
    expect(page.brandMentions).toEqual(['microsoft'])
  })

  it('does not take "Log in with Google" as the page presenting itself as Google', () => {
    const page = factsOf('https://whimsical.com/login', 'Whimsical Login', WHIMSICAL)
    expect(page.brandMentions).toEqual([])
    expect(page.ssoBrands).toEqual(['google'])
    const verdict = evaluate({ page, network: { exfilRequests: [] } })
    expect(verdict.level).toBe('safe')
  })

  it('recognizes common SSO wordings in several languages', () => {
    for (const text of [
      'Sign in with Google',
      'Continue with Microsoft',
      'Sign up using Apple',
      'Log in with your Google account',
      'Accedi con Google',
      'Continua con Apple',
      'Iniciar sesión con Google',
      'Se connecter avec Microsoft',
      'Mit Google anmelden',
    ]) {
      const { text: rest, ssoBrands } = splitSsoMentions(text)
      expect(ssoBrands.length, text).toBe(1)
      expect(rest.toLowerCase(), text).not.toMatch(/google|microsoft|apple/)
    }
  })

  it('still counts the brand when the page names it outside a SSO button', () => {
    const page = factsOf(
      'https://secure-login-portal.com/',
      'Sign in - Google Accounts',
      '<h1>Sign in</h1><p>to continue to Gmail</p><button>Continue with Google</button><input type="password">',
    )
    expect(page.brandMentions).toEqual(['google'])
    expect(evaluate({ page, network: { exfilRequests: [] } }).score).toBeGreaterThanOrEqual(30)
  })

  it('keeps the AI from flagging the logo on a SSO button', () => {
    const page = factsOf('https://whimsical.com/login', 'Whimsical Login', WHIMSICAL)
    const ai = { url: page.url, brandId: 'google', asksForCredentials: true, confidence: 0.9 }
    expect(aiBrandImitation({ page, network: { exfilRequests: [] }, ai })).toBeNull()
    expect(SYSTEM_PROMPT).toMatch(/sign in with/i)
  })
})
