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

/**
 * createDocument() resolves before the offscreen page's module script has registered its
 * listener, so the first message can find no receiver: retry briefly in that case only.
 */
async function toOffscreen<T>(msg: OffscreenMessage): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = (await chrome.runtime.sendMessage(msg)) as T | undefined
      if (res !== undefined) return res
      throw new Error('Receiving end does not exist')
    } catch (err) {
      const noReceiver = err instanceof Error && err.message.includes('Receiving end does not exist')
      if (!noReceiver || attempt >= 10) throw err
      await new Promise((r) => setTimeout(r, 100))
    }
  }
}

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
  const started = Date.now()
  let step = 'checking model availability'
  try {
    const status = await aiAvailability()
    if (status !== 'available') throw new Error(`model is ${status}`)
    step = 'reading page text'
    const page = (await chrome.tabs.sendMessage(tabId, { type: 'get-text' } satisfies TabMessage)) as PageText
    step = 'taking screenshot'
    const screenshot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 70 })
    step = 'running Gemini Nano'
    const result = await toOffscreen<AiAnalyzeResponse>({ target: 'offscreen', type: 'ai-analyze', url, page, screenshot })
    console.info(`[hookwise] AI analyzed ${url} in ${Date.now() - started} ms`, result)
    await save(tabId, result)
  } catch (err) {
    // Saved, not swallowed: the popup shows why the AI did not run. Reloading the page retries.
    const error = `${step}: ${err instanceof Error ? err.message : String(err)}`
    console.warn(`[hookwise] AI failed on ${url}`, error)
    await save(tabId, { url, brandId: null, asksForCredentials: false, confidence: 0, error })
  } finally {
    running.delete(key)
  }
}

/** Returns and forgets whether the tab was waiting to be analyzed. */
export function takePending(tabId: number): boolean {
  return pending.delete(tabId)
}
