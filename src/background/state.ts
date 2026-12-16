import { evaluate } from '../rules'
import type { Facts, Verdict } from '../shared/types'

export interface TabState {
  facts: Facts
  verdict: Verdict
}

// chrome.storage.session survives service worker restarts but not a browser restart.
const key = (tabId: number) => `tab:${tabId}`

const emptyFacts = (): Facts => ({ network: { exfilRequests: [] } })

export async function getTabState(tabId: number): Promise<TabState | null> {
  return ((await chrome.storage.session.get(key(tabId)))[key(tabId)] as TabState | undefined) ?? null
}

export async function clearTab(tabId: number): Promise<void> {
  await chrome.storage.session.remove(key(tabId))
}

// Page facts, network hits and RDAP answers arrive concurrently: apply them one at a time per tab.
const queues = new Map<number, Promise<unknown>>()

export function updateTab(tabId: number, mutate: (facts: Facts) => void): Promise<TabState> {
  const run = async (): Promise<TabState> => {
    const facts = (await getTabState(tabId))?.facts ?? emptyFacts()
    mutate(facts)
    const state: TabState = { facts, verdict: evaluate(facts) }
    await chrome.storage.session.set({ [key(tabId)]: state })
    return state
  }
  const next = (queues.get(tabId) ?? Promise.resolve()).then(run, run)
  queues.set(tabId, next)
  return next
}
