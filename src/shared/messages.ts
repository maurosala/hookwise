import type { PageText } from './ai'
import type { AiFacts, Facts, PageFacts, Verdict } from './types'

/** Content script or popup -> service worker. */
export type Message =
  | { type: 'page-facts'; facts: PageFacts }
  | { type: 'get-verdict'; tabId: number }
  | { type: 'leave-page' }

/** Service worker -> content script of a tab. */
export type TabMessage =
  | { type: 'verdict'; verdict: Verdict }
  | { type: 'rescan' }
  /** Answered with PageText, for the AI. */
  | { type: 'get-text' }

/** Service worker -> offscreen document (the only place the Prompt API is available). */
export type OffscreenMessage =
  | { target: 'offscreen'; type: 'ai-availability' }
  | { target: 'offscreen'; type: 'ai-analyze'; url: string; page: PageText; screenshot: string }

export type AiAnalyzeResponse = AiFacts

export interface VerdictResponse {
  verdict: Verdict | null
  facts: Facts | null
}
