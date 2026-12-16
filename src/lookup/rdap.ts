import type { DomainFacts } from '../shared/types'

/**
 * RDAP is the JSON-over-HTTPS replacement for WHOIS, so it works with fetch().
 * IANA publishes which RDAP server answers for each TLD.
 */
const IANA_BOOTSTRAP = 'https://data.iana.org/rdap/dns.json'
const DAY_MS = 86_400_000

interface Bootstrap {
  services: [string[], string[]][]
}

interface RdapDomain {
  events?: { eventAction: string; eventDate: string }[]
  entities?: { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]] }[]
}

let bootstrap: Promise<Map<string, string>> | null = null

export function parseBootstrap(json: Bootstrap): Map<string, string> {
  const map = new Map<string, string>()
  for (const [tlds, urls] of json.services) {
    const base = urls.find((u) => u.startsWith('https://')) ?? urls[0]
    if (!base) continue
    for (const tld of tlds) map.set(tld.toLowerCase(), base.replace(/\/$/, ''))
  }
  return map
}

function loadBootstrap(): Promise<Map<string, string>> {
  bootstrap ??= fetch(IANA_BOOTSTRAP)
    .then((r) => r.json() as Promise<Bootstrap>)
    .then(parseBootstrap)
    .catch((err: unknown) => {
      bootstrap = null // retry on the next lookup
      throw err
    })
  return bootstrap
}

export function parseRdap(domain: string, json: RdapDomain, now = Date.now()): DomainFacts {
  const registered = json.events?.find((e) => e.eventAction === 'registration')?.eventDate
  const registrarCard = json.entities?.find((e) => e.roles?.includes('registrar'))?.vcardArray?.[1]
  const registrar = registrarCard?.find(([field]) => field === 'fn')?.[3]
  return {
    domain,
    ageDays: registered ? Math.floor((now - Date.parse(registered)) / DAY_MS) : undefined,
    registrar,
  }
}

export async function lookupDomain(domain: string): Promise<DomainFacts> {
  try {
    const tld = domain.split('.').pop()?.toLowerCase() ?? ''
    const base = (await loadBootstrap()).get(tld)
    if (!base) return { domain, error: `No RDAP server for .${tld}` }
    const res = await fetch(`${base}/domain/${encodeURIComponent(domain)}`, {
      headers: { accept: 'application/rdap+json' },
    })
    if (!res.ok) return { domain, error: `RDAP HTTP ${res.status}` }
    return parseRdap(domain, (await res.json()) as RdapDomain)
  } catch (err) {
    return { domain, error: err instanceof Error ? err.message : String(err) }
  }
}
