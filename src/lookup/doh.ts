import type { DnsFacts, MxRecord } from '../shared/types'

/**
 * DNS-over-HTTPS with the JSON API that Cloudflare and Google both offer.
 * Extensions cannot open UDP/TCP sockets, so this is how DNS works from the browser.
 * The resolver sees the domain name, not the page URL.
 */
const RESOLVERS = ['https://cloudflare-dns.com/dns-query', 'https://dns.google/resolve']

const RRTYPE = { NS: 2, MX: 15 } as const
type RecordType = keyof typeof RRTYPE

export interface DohResponse {
  /** DNS RCODE: 0 NOERROR, 3 NXDOMAIN. */
  Status: number
  Answer?: { name: string; type: number; TTL: number; data: string }[]
}

const stripDot = (name: string) => name.replace(/\.$/, '').toLowerCase()

async function query(name: string, type: RecordType): Promise<DohResponse> {
  let lastError: unknown
  for (const base of RESOLVERS) {
    try {
      const url = `${base}?name=${encodeURIComponent(name)}&type=${type}`
      const res = await fetch(url, { headers: { accept: 'application/dns-json' } })
      if (res.ok) return (await res.json()) as DohResponse
      lastError = new Error(`DoH HTTP ${res.status}`)
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

export function parseNs(res: DohResponse): string[] {
  return (res.Answer ?? []).filter((a) => a.type === RRTYPE.NS).map((a) => stripDot(a.data))
}

export function parseMx(res: DohResponse): MxRecord[] {
  return (res.Answer ?? [])
    .filter((a) => a.type === RRTYPE.MX)
    .map((a) => {
      const [priority = '0', host = ''] = a.data.trim().split(/\s+/)
      return { priority: Number(priority), host: stripDot(host) }
    })
    .sort((a, b) => a.priority - b.priority)
}

/** RFC 7505 "null MX" (0 .): the domain states that it accepts no email. */
export const isNullMx = (mx: MxRecord[]) => mx.length === 1 && mx[0]!.host === ''

export function toDnsFacts(domain: string, ns: DohResponse, mx: DohResponse): DnsFacts {
  if (ns.Status === 3) return { domain, ns: [], mx: [], error: 'NXDOMAIN' }
  return { domain, ns: parseNs(ns), mx: parseMx(mx) }
}

export async function lookupDns(domain: string): Promise<DnsFacts> {
  try {
    const [ns, mx] = await Promise.all([query(domain, 'NS'), query(domain, 'MX')])
    return toDnsFacts(domain, ns, mx)
  } catch (err) {
    return { domain, ns: [], mx: [], error: err instanceof Error ? err.message : String(err) }
  }
}
