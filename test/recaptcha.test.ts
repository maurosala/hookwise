// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'
import { stripRecaptchaNotice } from '../src/shared/recaptcha'

function factsOf(url: string, title: string, body: string) {
  document.title = title
  document.body.innerHTML = body
  return { ...collectPageFacts(document, new URL(url) as unknown as Location), exfilCodeHits: [] }
}

// Trimmed from https://militaria.pl/en/p/gs-training-machete-184058 (23 Dec 2026): a hidden
// login form outside any dialog, and the notice Google asks sites to show in the footer.
const NOTICE = `
  <div class="mfooter-bottom__recaptcha">
    This site is protected by reCAPTCHA and the Google
    <a href="https://policies.google.com/privacy">Privacy Policy</a>
    and
    <a href="https://policies.google.com/terms">Terms of Service</a>
    apply.
  </div>`
const LOGIN = '<form id="login-form"><input type="email"><input type="password"></form>'

describe('reCAPTCHA notice', () => {
  it('does not take the notice as the page presenting itself as Google', () => {
    const page = factsOf('https://militaria.pl/en/p/1', 'GS training machete - Militaria.pl Shop', LOGIN + NOTICE)
    expect(page.brandMentions).toEqual([])
    expect(evaluate({ page, network: { exfilRequests: [] } }).level).toBe('safe')
  })

  it('removes the notice even where the text sample would cut it in half', () => {
    const start = 'This site is protected by reCAPTCHA and the Google'.length
    const filler = 'x'.repeat(5_000 - start - 1)
    const page = factsOf('https://militaria.pl/', 'Shop', `${LOGIN}<p>${filler} This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.</p>`)
    expect(page.brandMentions).toEqual([])
  })

  it('still counts Google named elsewhere on the page', () => {
    const page = factsOf('https://secure-login-portal.com/', 'Sign in', `<h1>Sign in to Google</h1>${LOGIN}${NOTICE}`)
    expect(page.brandMentions).toEqual(['google'])
  })

  it('does not swallow a brand that merely follows the word reCAPTCHA', () => {
    for (const text of ['Protected by reCAPTCHA Sign in to your Google account', 'reCAPTCHA Google Accounts']) {
      expect(stripRecaptchaNotice(text), text).toMatch(/google/i)
    }
  })

  it('recognizes the notice in several languages', () => {
    for (const text of [
      'Questo sito è protetto da reCAPTCHA e si applicano le Norme sulla privacy e i Termini di servizio di Google.',
      'Este sitio está protegido por reCAPTCHA y se aplican la Política de privacidad y los Términos de servicio de Google.',
      "Ce site est protégé par reCAPTCHA et les Règles de confidentialité et Conditions d'utilisation de Google s'appliquent.",
      'Diese Website ist durch reCAPTCHA geschützt und es gelten die Datenschutzbestimmungen und Nutzungsbedingungen von Google.',
      'Ta strona jest chroniona przez reCAPTCHA i obowiązują na niej Polityka prywatności i Warunki korzystania z usługi firmy Google.',
    ]) {
      expect(stripRecaptchaNotice(text), text).not.toMatch(/google/i)
    }
  })
})
