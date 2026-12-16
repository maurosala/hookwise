// Minimal typings for Chrome's built-in Prompt API (Gemini Nano), as documented at
// https://developer.chrome.com/docs/ai/prompt-api. Not shipped by TypeScript or @types/chrome yet.

type LanguageModelAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available'

interface LanguageModelExpected {
  type: 'text' | 'image' | 'audio'
  languages?: string[]
}

interface LanguageModelOptions {
  expectedInputs?: LanguageModelExpected[]
  expectedOutputs?: LanguageModelExpected[]
}

interface LanguageModelMessageContent {
  type: 'text' | 'image' | 'audio'
  value: string | Blob | ImageBitmap | HTMLCanvasElement
}

interface LanguageModelMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | LanguageModelMessageContent[]
}

interface LanguageModelCreateMonitor extends EventTarget {
  addEventListener(type: 'downloadprogress', listener: (e: Event & { loaded: number }) => void): void
}

interface LanguageModelCreateOptions extends LanguageModelOptions {
  initialPrompts?: LanguageModelMessage[]
  temperature?: number
  topK?: number
  signal?: AbortSignal
  monitor?: (m: LanguageModelCreateMonitor) => void
}

interface LanguageModelPromptOptions {
  signal?: AbortSignal
  responseConstraint?: object
}

interface LanguageModelSession {
  prompt(input: string | LanguageModelMessage[], options?: LanguageModelPromptOptions): Promise<string>
  clone(options?: { signal?: AbortSignal }): Promise<LanguageModelSession>
  destroy(): void
}

declare const LanguageModel: {
  availability(options?: LanguageModelOptions): Promise<LanguageModelAvailability>
  create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>
}
