import { describe, expect, it } from 'vitest'
import { claimPage, sendSafely } from '../src/content/guard'

/** A fake chrome.runtime: id becomes undefined when the extension is reloaded (orphaned script). */
const runtime = (id: string | undefined = 'ext'): { id: string | undefined } => ({ id })

describe('claimPage', () => {
  it('lets the first instance start', () => {
    expect(claimPage({}, runtime())).toBe(true)
  })

  it('stops a second injection while the first instance is alive', () => {
    const scope = {}
    claimPage(scope, runtime())
    expect(claimPage(scope, runtime())).toBe(false)
  })

  it('lets a new instance start after the extension reload orphaned the old one', () => {
    const scope = {}
    const old = runtime()
    claimPage(scope, old)
    old.id = undefined // what Chrome does to the old script's runtime on reload
    expect(claimPage(scope, runtime())).toBe(true)
  })

  it('treats a runtime that throws as orphaned', () => {
    const scope = {}
    const old = {
      get id(): string {
        throw new Error('Extension context invalidated.')
      },
    }
    claimPage(scope, old)
    expect(claimPage(scope, runtime())).toBe(true)
  })
})

describe('sendSafely', () => {
  const withChrome = (sendMessage: () => unknown) => {
    ;(globalThis as { chrome?: unknown }).chrome = { runtime: { sendMessage } }
  }

  it('swallows the synchronous throw of an invalidated context', () => {
    withChrome(() => {
      throw new Error('Extension context invalidated.')
    })
    expect(sendSafely({ type: 'leave-page' })).toBe(false)
  })

  it('swallows a rejection that happens mid-call', async () => {
    withChrome(() => Promise.reject(new Error('Extension context invalidated.')))
    expect(sendSafely({ type: 'leave-page' })).toBe(true)
    await new Promise((r) => setTimeout(r, 0)) // an unhandled rejection would fail the run
  })
})
