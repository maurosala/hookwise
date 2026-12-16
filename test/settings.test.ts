import { describe, expect, it } from 'vitest'
import { evaluate, levelFor } from '../src/rules'
import { DEFAULT_SETTINGS, normalizeDomain } from '../src/shared/settings'
import { googleCloudInvitationShell } from './fixtures/pages'

describe('normalizeDomain', () => {
  it('reduces URLs and hosts to the registrable domain', () => {
    expect(normalizeDomain('https://Login.Example.co.uk/path?q=1')).toBe('example.co.uk')
    expect(normalizeDomain('  shop.example.com ')).toBe('example.com')
  })

  it('rejects input that is not a domain', () => {
    expect(normalizeDomain('')).toBeNull()
    expect(normalizeDomain('localhost')).toBeNull()
    expect(normalizeDomain('not a domain')).toBeNull()
  })
})

describe('sensitivity', () => {
  it('moves the thresholds', () => {
    expect(levelFor(40, 'relaxed')).toBe('suspicious')
    expect(levelFor(40, 'normal')).toBe('suspicious')
    expect(levelFor(50, 'normal')).toBe('suspicious')
    expect(levelFor(50, 'strict')).toBe('phishing')
    expect(levelFor(25, 'normal')).toBe('safe')
    expect(levelFor(25, 'strict')).toBe('suspicious')
  })
})

describe('trusted domains', () => {
  it('skips the rules for a trusted domain', () => {
    const verdict = evaluate(googleCloudInvitationShell, {
      ...DEFAULT_SETTINGS,
      trustedDomains: ['googlecloudinvitation.com'],
    })
    expect(verdict).toMatchObject({ level: 'safe', score: 0, trusted: true })
  })

  it('still flags the page when another domain is trusted', () => {
    const verdict = evaluate(googleCloudInvitationShell, { ...DEFAULT_SETTINGS, trustedDomains: ['example.com'] })
    expect(verdict.level).toBe('phishing')
  })
})
