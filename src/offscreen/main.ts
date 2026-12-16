import { AI_OPTIONS, AI_TIMEOUT_MS, RESPONSE_SCHEMA, SYSTEM_PROMPT, buildUserPrompt, parseAiResponse } from '../shared/ai'
import type { OffscreenMessage } from '../shared/messages'
import type { AiFacts } from '../shared/types'

// One base session with the system prompt; each page gets a clone so pages never share context.
let base: Promise<LanguageModelSession> | null = null

function baseSession(): Promise<LanguageModelSession> {
  base ??= LanguageModel.create({
    ...AI_OPTIONS,
    initialPrompts: [{ role: 'system', content: SYSTEM_PROMPT }],
  }).catch((err: unknown) => {
    base = null
    throw err
  })
  return base
}

async function analyze(url: string, msg: Extract<OffscreenMessage, { type: 'ai-analyze' }>): Promise<AiFacts> {
  const signal = AbortSignal.timeout(AI_TIMEOUT_MS)
  let session: LanguageModelSession | undefined
  try {
    if ((await LanguageModel.availability(AI_OPTIONS)) !== 'available') {
      return { url, brandId: null, asksForCredentials: false, confidence: 0, error: 'Model not available' }
    }
    session = await (await baseSession()).clone({ signal })
    const screenshot = await (await fetch(msg.screenshot)).blob()
    const raw = await session.prompt(
      [
        {
          role: 'user',
          content: [
            { type: 'image', value: screenshot },
            { type: 'text', value: buildUserPrompt(msg.page) },
          ],
        },
      ],
      { signal, responseConstraint: RESPONSE_SCHEMA },
    )
    return parseAiResponse(url, raw)
  } catch (err) {
    const error = signal.aborted ? 'Timed out' : err instanceof Error ? err.message : String(err)
    return { url, brandId: null, asksForCredentials: false, confidence: 0, error }
  } finally {
    session?.destroy()
  }
}

chrome.runtime.onMessage.addListener((msg: OffscreenMessage, _sender, sendResponse) => {
  if (msg.target !== 'offscreen') return false
  if (msg.type === 'ai-availability') {
    LanguageModel.availability(AI_OPTIONS).then(sendResponse, () => sendResponse('unavailable'))
    return true
  }
  if (msg.type === 'ai-analyze') {
    void analyze(msg.url, msg).then(sendResponse)
    return true
  }
  return false
})
