import { evaluate } from '../rules'
import { loadSettings } from '../shared/settings'
import type { Facts, Verdict } from '../shared/types'

export interface TabState {
  facts: Facts
  verdict: Verdict
}

// chrome.storage.session survives service worker restarts but not a browser restart.
const PREFIX = 'tab:'
const key = (tabId: number) => `${PREFIX}${tabId}`

const emptyFacts = (): Facts => ({ network: { exfilRequests: [] } })

export async function getTabState(tabId: number): Promise<TabState | null> {
  return ((await chrome.storage.session.get(key(tabId)))[key(tabId)] as TabState | undefined) ?? null
}

export async function clearTab(tabId: number): Promise<void> {
  await chrome.storage.session.remove(key(tabId))
}

export async function trackedTabIds(): Promise<number[]> {
  const all = await chrome.storage.session.get(null)
  return Object.keys(all)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => Number(k.slice(PREFIX.length)))
}

// Page facts, network hits and RDAP answers arrive concurrently: apply them one at a time per tab.
const queues = new Map<number, Promise<unknown>>()

/** Applies a change to the tab's facts (none to just re-score, e.g. after a settings change). */
export function updateTab(tabId: number, mutate: (facts: Facts) => void = () => {}): Promise<TabState> {
  const run = async (): Promise<TabState> => {
    const facts = (await getTabState(tabId))?.facts ?? emptyFacts()
    mutate(facts)
    const state: TabState = { facts, verdict: evaluate(facts, await loadSettings()) }
    await chrome.storage.session.set({ [key(tabId)]: state })
    return state
  }
  const next = (queues.get(tabId) ?? Promise.resolve()).then(run, run)
  queues.set(tabId, next)
  return next
}
