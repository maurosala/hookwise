// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'

const LOGIN = '<input type="email"><input type="password">'

function factsOf(body: string, url = 'https://example.com/') {
  document.body.innerHTML = body
  return collectPageFacts(document, new URL(url) as unknown as Location)
}

const visibleField = (body: string) => factsOf(body).hasVisibleCredentialField
const asksForPassword = (body: string) => factsOf(body).asksForPassword

describe('hasVisibleCredentialField', () => {
  it('is true for a password or an email field on screen', () => {
    expect(visibleField(LOGIN)).toBe(true)
    expect(visibleField('<input type="email">')).toBe(true)
  })

  it('is false for a login form that is not shown', () => {
    expect(visibleField(`<div style="display:none">${LOGIN}</div>`)).toBe(false)
    expect(visibleField(`<div style="visibility:hidden">${LOGIN}</div>`)).toBe(false)
    expect(visibleField('<input type="hidden" name="email">')).toBe(false)
  })

  it('is true when only one of several login forms is shown', () => {
    expect(visibleField(`<div style="display:none">${LOGIN}</div>${LOGIN}`)).toBe(true)
  })

  it('is false without credential fields', () => {
    expect(visibleField('<input type="checkbox"><button>Print</button>')).toBe(false)
  })
})

describe('asksForPassword', () => {
  const HIDDEN_PASSWORD = '<input type="password" style="display:none">'

  it('is true for a password field on screen', () => {
    expect(asksForPassword(LOGIN)).toBe(true)
  })

  it('is false for a login form that is not shown', () => {
    expect(asksForPassword(`<form style="display:none">${LOGIN}</form>`)).toBe(false)
  })

  it('is true at the email step of a login that shows the password later', () => {
    expect(asksForPassword(`<form><input type="email">${HIDDEN_PASSWORD}</form>`)).toBe(true)
    expect(asksForPassword(`<form><input type="text" name="loginfmt">${HIDDEN_PASSWORD}</form>`)).toBe(true)
    expect(asksForPassword(`<div><input type="email"></div><div>${HIDDEN_PASSWORD}</div>`)).toBe(true)
  })

  it('is false for a newsletter field next to a hidden login form', () => {
    expect(asksForPassword(`<form style="display:none">${LOGIN}</form><form><input type="email"></form>`)).toBe(false)
  })
})

describe('a shop that sells a brand (tecnoprice.it)', () => {
  const page = (loginStyle: string) => `
    <h1>MacBook CTO Configure To Order</h1>
    <p>MacBook CTO significa scegliere una configurazione Apple personalizzata.</p>
    <div role="dialog"><input type="email" placeholder="La tua email"></div>
    <div role="complementary"><form style="${loginStyle}">
      <input type="text" name="username"><input type="password" name="password">
    </form></div>`
  const verdict = (loginStyle: string) => {
    document.title = 'MacBook CTO | Configurazione Apple - TecnoPrice'
    const facts = factsOf(page(loginStyle), 'https://tecnoprice.it/macbook-cto-configurazione-apple/')
    return evaluate({ page: { ...facts, exfilCodeHits: [] }, network: { exfilRequests: [] } })
  }

  it('is not flagged while its login panel is closed', () => {
    expect(verdict('display:none')).toMatchObject({ level: 'safe', score: 0 })
  })

  it('still flags the same page when it shows the password field', () => {
    expect(verdict('').signals.map((s) => s.id)).toEqual(['credential-form-on-brand'])
  })
})
