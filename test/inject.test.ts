import { describe, expect, it } from 'vitest'
import { isWebUrl } from '../src/shared/inject'

describe('isWebUrl', () => {
  it('accepts http and https pages', () => {
    expect(isWebUrl('https://example.com/login')).toBe(true)
    expect(isWebUrl('http://googletest.localhost:5180/')).toBe(true)
  })

  it('rejects browser pages and tabs whose URL Chrome hides', () => {
    expect(isWebUrl('chrome://newtab/')).toBe(false)
    expect(isWebUrl('chrome-extension://abc/src/options/index.html')).toBe(false)
    expect(isWebUrl('file:///Users/me/page.html')).toBe(false)
    expect(isWebUrl(undefined)).toBe(false)
  })
})
