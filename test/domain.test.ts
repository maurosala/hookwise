import { describe, expect, it } from 'vitest'
import { brandsInHostname, brandsInText, isOfficialHost, isPublicHost, registrableDomain } from '../src/shared/domain'

describe('domain helpers', () => {
  it('extracts the registrable domain', () => {
    expect(registrableDomain('login.example.co.uk')).toBe('example.co.uk')
    expect(registrableDomain('accounts.google.com')).toBe('google.com')
  })

  it('recognizes official hosts', () => {
    expect(isOfficialHost('accounts.google.com')).toBe(true)
    expect(isOfficialHost('login.microsoftonline.com')).toBe(true)
    expect(isOfficialHost('googlecloudinvitation.com')).toBe(false)
  })

  it('tells public domains from local, intranet and IP hosts', () => {
    expect(isPublicHost('googlecloudinvitation.com')).toBe(true)
    expect(isPublicHost('login.example.co.uk')).toBe(true)
    for (const host of ['portal.localhost', 'intranet.corp', 'app.test', 'foo.internal', 'myapp.local', '192.168.1.10']) {
      expect(isPublicHost(host)).toBe(false)
    }
  })

  it('finds brands in subdomain and domain', () => {
    expect(brandsInHostname('googlecloudinvitation.com').map((b) => b.id)).toEqual(['google'])
    expect(brandsInHostname('paypal.secure-login.xyz').map((b) => b.id)).toEqual(['paypal'])
    expect(brandsInHostname('example.org')).toEqual([])
  })

  it('matches brand keywords in text as whole words only', () => {
    expect(brandsInText('Sign in with Okta Verify').map((b) => b.id)).toEqual(['okta'])
    expect(brandsInText('pineapple pie')).toEqual([])
  })
})
