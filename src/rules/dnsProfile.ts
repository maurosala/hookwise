import { isPublicHost, registrableDomain } from '../shared/domain'
import type { Rule } from '../shared/types'

// DNS signals are weak on their own: many legitimate small sites have no mail and use cheap DNS.
// They get low weights and only matter next to stronger evidence.

/** No MX, or a null MX: the domain cannot receive email. Real organizations almost always can. */
export const noMx: Rule = ({ dns }) => {
  if (!dns || dns.error || !isPublicHost(dns.domain)) return null
  const nullMx = dns.mx.length === 1 && dns.mx[0]!.host === ''
  if (dns.mx.length > 0 && !nullMx) return null
  return { id: 'no-mx', weight: 10, message: `${dns.domain} cannot receive email (no MX record)` }
}

/**
 * Nameserver providers that hand out free zones with no checks and show up often in abuse reports.
 * Starter list: extend it from your own data. Matched on the nameserver's registrable domain.
 */
export const SUSPICIOUS_NS_PROVIDERS = ['afraid.org', 'dynu.com'] as const

export const suspiciousNs: Rule = ({ dns }) => {
  if (!dns || dns.error) return null
  const providers = new Set(dns.ns.map(registrableDomain))
  const hits = SUSPICIOUS_NS_PROVIDERS.filter((p) => providers.has(p))
  if (hits.length === 0) return null
  return { id: 'suspicious-ns', weight: 15, message: `DNS hosted on free provider ${hits.join(', ')}` }
}

/** The page loaded but its domain has no DNS zone: typical of domains already suspended. */
export const nxDomain: Rule = ({ dns }) => {
  if (dns?.error !== 'NXDOMAIN' || !isPublicHost(dns.domain)) return null
  return { id: 'nxdomain', weight: 15, message: `${dns.domain} no longer exists in DNS` }
}
