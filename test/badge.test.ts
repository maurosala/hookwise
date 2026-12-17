import { afterEach, describe, expect, it, vi } from 'vitest'
import { showVerdict } from '../src/background/badge'

const verdict = { score: 40, level: 'suspicious' as const, signals: [] }

function fakeAction(fail: boolean) {
  const call = vi.fn(() => (fail ? Promise.reject(new Error('No tab with id: 967718786.')) : Promise.resolve()))
  ;(globalThis as { chrome?: unknown }).chrome = { action: { setBadgeText: call, setBadgeBackgroundColor: call } }
  return call
}

afterEach(() => {
  delete (globalThis as { chrome?: unknown }).chrome
})

describe('showVerdict', () => {
  it('sets the badge of the tab', async () => {
    const call = fakeAction(false)
    await showVerdict(1, verdict)
    expect(call).toHaveBeenCalledWith({ tabId: 1, text: '?' })
  })

  it('does nothing when the tab was closed before the verdict arrived', async () => {
    fakeAction(true)
    await expect(showVerdict(967718786, verdict)).resolves.toBeUndefined()
  })
})
