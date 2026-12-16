import type { DomainFacts } from '../shared/types'
import { lookupDomain } from './rdap'

const TTL_MS = 24 * 60 * 60 * 1000

interface Entry {
  at: number
  facts: DomainFacts
}

/** RDAP results cached in chrome.storage.local for a day, so each domain is looked up once. */
export async function cachedLookupDomain(domain: string): Promise<DomainFacts> {
  const key = `rdap:${domain}`
  const stored = (await chrome.storage.local.get(key))[key] as Entry | undefined
  if (stored && Date.now() - stored.at < TTL_MS) return stored.facts
  const facts = await lookupDomain(domain)
  if (!facts.error) await chrome.storage.local.set({ [key]: { at: Date.now(), facts } satisfies Entry })
  return facts
}
