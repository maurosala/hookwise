import { describe, expect, it } from 'vitest'
import { parseBootstrap, parseRdap } from '../src/lookup/rdap'

describe('rdap', () => {
  it('maps TLDs to their RDAP server', () => {
    const map = parseBootstrap({
      services: [[['com', 'net'], ['https://rdap.verisign.com/com/v1/']]],
    })
    expect(map.get('com')).toBe('https://rdap.verisign.com/com/v1')
    expect(map.get('net')).toBe('https://rdap.verisign.com/com/v1')
  })

  it('computes domain age and registrar', () => {
    const facts = parseRdap(
      'googlecloudinvitation.com',
      {
        events: [{ eventAction: 'registration', eventDate: '2026-12-16T10:35:44Z' }],
        entities: [{ roles: ['registrar'], vcardArray: ['vcard', [['fn', {}, 'text', 'NameSilo, LLC']]] }],
      },
      Date.parse('2026-12-16T13:47:00Z'),
    )
    expect(facts).toEqual({ domain: 'googlecloudinvitation.com', ageDays: 0, registrar: 'NameSilo, LLC' })
  })
})
