import { shouldRunAi, type PageText } from '../shared/ai'
import type { AiAnalyzeResponse, OffscreenMessage, TabMessage } from '../shared/messages'
import { loadSettings } from '../shared/settings'
import type { TabState } from './state'

const OFFSCREEN_URL = 'src/offscreen/index.html'

let creating: Promise<void> | null = null

/** The Prompt API is not available in service workers: it runs in a hidden offscreen document. */
async function ensureOffscreen(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) return
  creating ??= chrome.offscreen
    .createDocument({
      url: OFFSCREEN_URL,
      reasons: [chrome.offscreen.Reason.BLOBS],
      justification: 'Runs the on-device Gemini Nano model on a page screenshot (converted to a Blob); the Prompt API is not available in service workers.',
    })
    .finally(() => {
      creating = null
    })
  await creating
}

const toOffscreen = <T>(msg: OffscreenMessage): Promise<T> => chrome.runtime.sendMessage(msg) as Promise<T>

export async function aiAvailability(): Promise<LanguageModelAvailability> {
  await ensureOffscreen()
  return toOffscreen<LanguageModelAvailability>({ target: 'offscreen', type: 'ai-availability' })
}

// Tabs whose analysis waits for the user to look at them (only the visible tab can be captured).
const pending = new Set<number>()
const running = new Set<string>()

/**
 * Called after every verdict. Runs Gemini Nano at most once per page, only on credential pages
 * the rules could not settle, and only while the tab is visible.
 */
export async function maybeRunAi(
  tabId: number,
  state: TabState,
  save: (tabId: number, result: AiAnalyzeResponse) => Promise<void>,
): Promise<void> {
  const { facts, verdict } = state
  if (!shouldRunAi(facts, verdict, await loadSettings())) {
    pending.delete(tabId)
    return
  }
  const url = facts.page!.url
  const key = `${tabId}|${url}`
  if (running.has(key)) return

  const tab = await chrome.tabs.get(tabId).catch(() => null)
  if (!tab) return
  if (!tab.active) {
    pending.add(tabId)
    return
  }

  running.add(key)
  pending.delete(tabId)
  try {
    if ((await aiAvailability()) !== 'available') return
    const page = (await chrome.tabs.sendMessage(tabId, { type: 'get-text' } satisfies TabMessage)) as PageText
    const screenshot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 70 })
    const result = await toOffscreen<AiAnalyzeResponse>({ target: 'offscreen', type: 'ai-analyze', url, page, screenshot })
    await save(tabId, result)
  } catch {
    // Tab closed, navigated or not capturable (window minimized): try again on the next verdict.
  } finally {
    running.delete(key)
  }
}

/** Returns and forgets whether the tab was waiting to be analyzed. */
export function takePending(tabId: number): boolean {
  return pending.delete(tabId)
}
