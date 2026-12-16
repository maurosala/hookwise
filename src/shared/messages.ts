import type { Facts, PageFacts, Verdict } from './types'

/** Content script or popup -> service worker. */
export type Message =
  | { type: 'page-facts'; facts: PageFacts }
  | { type: 'get-verdict'; tabId: number }
  | { type: 'leave-page' }

/** Service worker -> content script of a tab. */
export type TabMessage = { type: 'verdict'; verdict: Verdict } | { type: 'rescan' }

export interface VerdictResponse {
  verdict: Verdict | null
  facts: Facts | null
}
