// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'
import { withoutAppStoreNames } from '../src/shared/appStores'

function factsOf(url: string, title: string, body: string) {
  document.title = title
  document.body.innerHTML = body
  return { ...collectPageFacts(document, new URL(url) as unknown as Location), exfilCodeHits: [] }
}

// Trimmed from a Zucchetti HR self-service login (18 Dec 2026): username/password plus
// links to the company's mobile app in the stores.
const HR_PORTAL = `
  <h1>Welcome to Your Human Resources Self-Service Portal</h1>
  <p>Inserisci le tue credenziali di accesso personali</p>
  <form><input name="m_cUserName" type="text"><input name="m_cPassword" type="password">
    <input type="submit" value="Vai alla Home Page"></form>
  <a href="#">Hai dimenticato la password?</a>
  <p>Scarica l'App dedicata dagli store!</p>
  <p>Disponibile per Apple Store, Google Play e Huawei App Gallery</p>
  <a href="https://apps.apple.com/app/x"><img src="apple.svg"></a>
  <a href="https://play.google.com/store/apps/details?id=x"><img src="google.svg"></a>`

describe('app store names', () => {
  it('does not take "available on Google Play" as the page presenting itself as Google', () => {
    const page = factsOf('https://saas.hrzucchetti.it/hr/jsp/login.jsp', 'Login Page', HR_PORTAL)
    expect(page.brandMentions).toEqual([])
    const verdict = evaluate({ page, network: { exfilRequests: [] } })
    expect(verdict.level).toBe('safe')
  })

  it('removes the usual store names and badge wordings', () => {
    for (const text of [
      'Get it on Google Play',
      'Download on the App Store',
      'Disponibile su Google Play Store e Apple App Store',
      'Scaricala dal Play Store, dal Mac App Store o dal Microsoft Store',
    ]) {
      expect(withoutAppStoreNames(text), text).not.toMatch(/google|apple|microsoft/i)
    }
  })

  it('still counts the brand when the page names it on its own', () => {
    const page = factsOf('https://login-check.example/', 'Sign in - Google Accounts',
      '<p>Google</p><input type="password"><p>Get it on Google Play</p>')
    expect(page.brandMentions).toEqual(['google'])
  })
})
