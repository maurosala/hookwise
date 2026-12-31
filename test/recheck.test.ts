// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { debounce } from '../src/content/debounce'
import type { Message } from '../src/shared/messages'

const sendMessage = vi.fn((_msg: Message) => Promise.resolve())

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('chrome', { runtime: { id: 'hookwise', sendMessage, onMessage: { addListener: vi.fn() } } })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('reports a login added to a page that never stops changing', async () => {
  document.body.innerHTML = '<p id="countdown"></p>'
  await import('../src/content/index')
  const sawLogin = () => sendMessage.mock.calls.some(([msg]) => msg.type === 'page-facts' && msg.facts.hasPasswordField)

  document.body.insertAdjacentHTML('beforeend', '<form><input type="password"></form>')
  // A countdown that changes the page more often than the debounce.
  for (let i = 0; i < 8; i++) {
    document.querySelector('#countdown')!.innerHTML = `<b>${i}</b>`
    await vi.advanceTimersByTimeAsync(200)
  }
  expect(sawLogin()).toBe(true)
})

describe('debounce', () => {
  it('runs once, after the calls stop', () => {
    const task = vi.fn()
    const run = debounce(task, 500, 1_500)
    run()
    vi.advanceTimersByTime(400)
    run()
    vi.advanceTimersByTime(499)
    expect(task).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(task).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5_000)
    expect(task).toHaveBeenCalledTimes(1)
  })

  it('runs every 1,500 ms while the calls go on', () => {
    const task = vi.fn()
    const run = debounce(task, 500, 1_500)
    for (let ms = 0; ms < 4_500; ms += 100) {
      run()
      vi.advanceTimersByTime(100)
    }
    expect(task.mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(task.mock.calls.length).toBeLessThanOrEqual(3)
  })

  it('does not run after cancel', () => {
    const task = vi.fn()
    const run = debounce(task, 500, 1_500)
    run()
    run.cancel()
    vi.advanceTimersByTime(5_000)
    expect(task).not.toHaveBeenCalled()
  })
})
