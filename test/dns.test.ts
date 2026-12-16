import { describe, expect, it } from 'vitest'
import { isNullMx, parseMx, parseNs, toDnsFacts, type DohResponse } from '../src/lookup/doh'
import { noMx, nxDomain, suspiciousNs } from '../src/rules/dnsProfile'
import type { DnsFacts, Facts } from '../src/shared/types'

const facts = (dns: DnsFacts): Facts => ({ network: { exfilRequests: [] }, dns })

describe('DoH parsing', () => {
  // Shape of the Cloudflare / Google JSON API, values from googlecloudinvitation.com on 2026-12-16.
  const ns: DohResponse = {
    Status: 0,
    Answer: [
      { name: 'googlecloudinvitation.com.', type: 2, TTL: 3600, data: 'pro2.webrserver.com.' },
      { name: 'googlecloudinvitation.com.', type: 2, TTL: 3600, data: 'PRO1.webrserver.com.' },
    ],
  }
  const mx: DohResponse = {
    Status: 0,
    Answer: [
      { name: 'googlecloudinvitation.com.', type: 15, TTL: 3600, data: '10 backup.example.' },
      { name: 'googlecloudinvitation.com.', type: 15, TTL: 3600, data: '0 googlecloudinvitation.com.' },
    ],
  }

  it('parses NS records without trailing dot, lower-cased', () => {
    expect(parseNs(ns)).toEqual(['pro2.webrserver.com', 'pro1.webrserver.com'])
  })

  it('parses MX records sorted by priority', () => {
    expect(parseMx(mx)).toEqual([
      { priority: 0, host: 'googlecloudinvitation.com' },
      { priority: 10, host: 'backup.example' },
    ])
  })

  it('recognizes a null MX', () => {
    expect(isNullMx(parseMx({ Status: 0, Answer: [{ name: 'x.', type: 15, TTL: 1, data: '0 .' }] }))).toBe(true)
  })

  it('maps NXDOMAIN to an error', () => {
    expect(toDnsFacts('gone.example', { Status: 3 }, { Status: 3 }).error).toBe('NXDOMAIN')
  })
})

describe('DNS rules', () => {
  const base: DnsFacts = { domain: 'example.com', ns: ['ns1.example.net'], mx: [{ priority: 10, host: 'mx.example.com' }] }

  it('flags a domain with no MX or a null MX', () => {
    expect(noMx(facts({ ...base, mx: [] }))?.id).toBe('no-mx')
    expect(noMx(facts({ ...base, mx: [{ priority: 0, host: '' }] }))?.id).toBe('no-mx')
    expect(noMx(facts(base))).toBeNull()
  })

  it('flags free DNS providers by registrable domain', () => {
    expect(suspiciousNs(facts({ ...base, ns: ['ns1.afraid.org'] }))?.id).toBe('suspicious-ns')
    expect(suspiciousNs(facts({ ...base, ns: ['ns1.notafraid.org'] }))).toBeNull()
  })

  it('never calls a local or intranet domain missing from public DNS', () => {
    for (const domain of ['portal.localhost', 'intranet.corp', 'app.test', 'myapp.local']) {
      expect(nxDomain(facts({ domain, ns: [], mx: [], error: 'NXDOMAIN' }))).toBeNull()
      expect(noMx(facts({ domain, ns: [], mx: [] }))).toBeNull()
    }
  })

  it('flags NXDOMAIN and ignores other lookup errors', () => {
    expect(nxDomain(facts({ ...base, ns: [], mx: [], error: 'NXDOMAIN' }))?.id).toBe('nxdomain')
    expect(noMx(facts({ ...base, mx: [], error: 'DoH HTTP 500' }))).toBeNull()
  })
})
