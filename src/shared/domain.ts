import { parse } from 'tldts'
import { BRANDS, type Brand } from './brands'

/** eTLD+1, e.g. "login.example.co.uk" -> "example.co.uk". Falls back to the host itself. */
export function registrableDomain(hostname: string): string {
  return parse(hostname).domain ?? hostname.toLowerCase()
}

/**
 * True when one part of a page title ("My account | GiustoPc") is the name in the hostname
 * (giustopc.com): the page presents itself as the site it is on. A title that is only the name does
 * not count: bait domains (secure-login.com) repeat the title of the page.
 */
export function titleNamesSite(title: string, hostname: string): boolean {
  // Private suffixes, so that the name on free hosting (x.pages.dev) is the customer's.
  const { domain, domainWithoutSuffix } = parse(hostname, { allowPrivateDomains: true })
  if (!domain || !domainWithoutSuffix) return false
  const names = [domain, domainWithoutSuffix].map(lettersAndDigits)
  const parts = title.split(TITLE_SEPARATOR).map(lettersAndDigits).filter(Boolean)
  return parts.length > 1 && parts.some((part) => names.includes(part))
}

const TITLE_SEPARATOR = /\s*[|•·–—‹›«»]\s*|\s+[-:]\s+|:\s+/

/** "Caffè Più" and "caffe-piu" are the same name. */
const lettersAndDigits = (text: string): string =>
  text.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * True for domains under a public (ICANN) suffix. False for IPs and for local or intranet
 * names (.localhost, .test, .local, .internal, .corp…), which public DNS and RDAP cannot know.
 */
export function isPublicHost(hostname: string): boolean {
  const r = parse(hostname)
  return !r.isIp && r.isIcann === true
}

export function isOfficialFor(hostname: string, brand: Brand): boolean {
  const { domain, publicSuffix, isIcann } = parse(hostname)
  if (domain && brand.officialDomains.includes(domain)) return true
  // Brand TLD (".microsoft"): only when it is the real public suffix of the host.
  return isIcann === true && publicSuffix !== null && (brand.officialSuffixes ?? []).includes(publicSuffix)
}

/** True when the host belongs to any known brand: such pages are never flagged for brand abuse. */
export function isOfficialHost(hostname: string): boolean {
  return BRANDS.some((b) => isOfficialFor(hostname, b))
}

/** Brands whose keyword appears anywhere in the hostname. */
export function brandsInHostname(hostname: string): Brand[] {
  const host = hostname.toLowerCase()
  return BRANDS.filter((b) => b.keywords.some((k) => host.includes(k)))
}

/** Brands whose keyword appears in free text (title, visible text). */
export function brandsInText(text: string): Brand[] {
  const lower = text.toLowerCase()
  return BRANDS.filter((b) => b.keywords.some((k) => new RegExp(`\\b${k}\\b`).test(lower)))
}
