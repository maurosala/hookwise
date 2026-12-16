// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { decideWarning } from '../src/content/decide'
import { PageWarning } from '../src/content/warning'
import type { Level, Verdict } from '../src/shared/types'

const verdict = (level: Level, score = 100): Verdict => ({
  level,
  score,
  signals: [{ id: 'brand-in-domain', weight: 40, message: 'Domain contains "Google" but is not an official domain' }],
})

const host = () => document.querySelector('hookwise-warning') as HTMLElement | null
const flush = () => new Promise((r) => setTimeout(r, 0)) // let MutationObserver callbacks run

describe('decideWarning', () => {
  const none = { block: false, banner: false }

  it('maps levels to views', () => {
    expect(decideWarning('phishing', none)).toBe('block')
    expect(decideWarning('suspicious', none)).toBe('banner')
    expect(decideWarning('safe', none)).toBe('none')
  })

  it('keeps the block after the banner was dismissed', () => {
    expect(decideWarning('phishing', { block: false, banner: true })).toBe('block')
  })

  it('does not show the banner after the block was dismissed', () => {
    expect(decideWarning('suspicious', { block: true, banner: false })).toBe('none')
  })
})

describe('PageWarning', () => {
  let current: PageWarning | undefined
  const warning = () => (current = new PageWarning())

  beforeEach(() => {
    document.documentElement.innerHTML = '<head></head><body><form><input type="password"></form></body>'
  })
  afterEach(() => current?.dispose())

  it('blocks the page on phishing and makes the form unreachable', () => {
    warning().update(verdict('phishing'))
    expect(host()).not.toBeNull()
    expect(host()!.getAttribute('style')).toContain('inset:0')
    expect(document.body.inert).toBe(true)
  })

  it('shows a banner on suspicious without blocking', () => {
    warning().update(verdict('suspicious', 40))
    expect(host()!.getAttribute('style')).toContain('top:0')
    expect(document.body.inert).toBeFalsy()
  })

  it('removes the warning when the page becomes safe', () => {
    const w = warning()
    w.update(verdict('phishing'))
    w.update(verdict('safe', 0))
    expect(host()).toBeNull()
    expect(document.body.inert).toBe(false)
  })

  it('puts the warning back if a page script removes it', async () => {
    warning().update(verdict('phishing'))
    host()!.remove()
    await flush()
    expect(host()).not.toBeNull()
  })

  it('restores its style if a page script hides it', async () => {
    warning().update(verdict('phishing'))
    host()!.setAttribute('style', 'display:none')
    await flush()
    expect(host()!.getAttribute('style')).toContain('display:block')
  })

  it('re-disables the form if a page script removes inert', async () => {
    warning().update(verdict('phishing'))
    document.body.inert = false
    document.body.removeAttribute('inert')
    await flush()
    expect(document.body.inert).toBe(true)
  })
})
