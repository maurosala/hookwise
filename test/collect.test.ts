// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'

const LOGIN = '<input type="email"><input type="password">'

function visibleField(body: string): boolean {
  document.body.innerHTML = body
  return collectPageFacts(document, new URL('https://example.com/') as unknown as Location).hasVisibleCredentialField
}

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
