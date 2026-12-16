import type { DnsFacts, DomainFacts } from '../shared/types'
import { lookupDns } from './doh'
import { lookupDomain } from './rdap'

const DAY_MS = 24 * 60 * 60 * 1000

interface Entry<T> {
  at: number
  value: T
}

// The content script reports a page several times while it renders: share one lookup per key.
const inflight = new Map<string, Promise<unknown>>()

/** Caches successful lookups in chrome.storage.local, so each domain is queried once per TTL. */
function cached<T extends { error?: string }>(key: string, ttlMs: number, lookup: () => Promise<T>): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined
  if (running) return running

  const run = async (): Promise<T> => {
    const stored = (await chrome.storage.local.get(key))[key] as Entry<T> | undefined
    if (stored && Date.now() - stored.at < ttlMs) return stored.value
    const value = await lookup()
    if (!value.error) await chrome.storage.local.set({ [key]: { at: Date.now(), value } satisfies Entry<T> })
    return value
  }
  const promise = run().finally(() => inflight.delete(key))
  inflight.set(key, promise)
  return promise
}

export const cachedLookupDomain = (domain: string): Promise<DomainFacts> =>
  cached(`rdap:${domain}`, DAY_MS, () => lookupDomain(domain))

// DNS changes more often than registration data.
export const cachedLookupDns = (domain: string): Promise<DnsFacts> =>
  cached(`dns:${domain}`, DAY_MS / 4, () => lookupDns(domain))
