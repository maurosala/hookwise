import type { Facts, PageFacts, Verdict } from './types'

export type Message =
  | { type: 'page-facts'; facts: PageFacts }
  | { type: 'get-verdict'; tabId: number }

export interface VerdictResponse {
  verdict: Verdict | null
  facts: Facts | null
}
