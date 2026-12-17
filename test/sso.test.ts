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

describe('single sign-on buttons', () => {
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
