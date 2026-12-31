import { describe, expect, it } from 'vitest'
import { evaluate } from '../src/rules'
import { aiBrandImitation } from '../src/rules/aiBrandImitation'
import { RESPONSE_SCHEMA, SYSTEM_PROMPT, buildUserPrompt, parseAiResponse, shouldRunAi } from '../src/shared/ai'
import { DEFAULT_SETTINGS } from '../src/shared/settings'
import type { AiFacts, Facts } from '../src/shared/types'
import { forumLogin, googleCloudInvitation, googleSignIn } from './fixtures/pages'

const ON = { ...DEFAULT_SETTINGS, aiEnabled: true }

/** A login page on an unbranded domain whose brand is only in the logo: the AI's target case. */
const logoOnlyKit: Facts = {
  page: {
    url: 'https://secure-portal-login.com/',
    hostname: 'secure-portal-login.com',
    title: 'Sign in',
    hasPasswordField: true,
    hasEmailField: true,
    hasVisibleCredentialField: true,
    asksForPassword: true,
    loginBrands: [],
    brandMentions: [],
    externalFormActions: [],
    exfilCodeHits: [],
  },
  network: { exfilRequests: [] },
}

const ai = (over: Partial<AiFacts> = {}): AiFacts => ({
  url: 'https://secure-portal-login.com/',
  brandId: 'microsoft',
  asksForCredentials: true,
  confidence: 0.9,
  ...over,
})

describe('parseAiResponse', () => {
  it('keeps known brands and clamps confidence', () => {
    expect(parseAiResponse('u', '{"brand":"microsoft","asksForCredentials":true,"confidence":1.4}')).toEqual({
      url: 'u',
      brandId: 'microsoft',
      asksForCredentials: true,
      confidence: 1,
      logo: '',
    })
  })

  it('maps none, other and unknown brands to null', () => {
    for (const brand of ['none', 'other', 'contoso']) {
      expect(parseAiResponse('u', `{"brand":"${brand}","asksForCredentials":true,"confidence":0.9}`).brandId).toBeNull()
    }
  })

  it('turns invalid JSON into an error, never a signal', () => {
    const facts = parseAiResponse('u', 'Sure! The brand is Microsoft.')
    expect(facts.error).toBeDefined()
    expect(facts.brandId).toBeNull()
  })
})

describe('logo recognition', () => {
  it('asks the model to describe the logo before naming the brand', () => {
    const keys = Object.keys(RESPONSE_SCHEMA.properties)
    expect(keys.indexOf('logo')).toBeLessThan(keys.indexOf('brand'))
    expect(RESPONSE_SCHEMA.required).toContain('logo')
  })

  it('describes each brand by logo shape, not colors alone', () => {
    const prompt = buildUserPrompt({ title: '', text: '', fields: [] })
    expect(prompt).toMatch(/microsoft.*2x2 grid of squares/i)
    expect(prompt).toMatch(/google.*letter "G"/i)
    expect(prompt).toMatch(/colors alone/i)
  })

  it('keeps the logo description, trimmed', () => {
    const raw = JSON.stringify({ logo: 'four squares in a grid' + ' x'.repeat(200), brand: 'microsoft', asksForCredentials: true, confidence: 0.9 })
    const facts = parseAiResponse('u', raw)
    expect(facts.logo?.startsWith('four squares in a grid')).toBe(true)
    expect(facts.logo!.length).toBeLessThanOrEqual(120)
  })
})

describe('prompt', () => {
  it('lists the known brands and constrains the answer to them', () => {
    expect(buildUserPrompt({ title: 'Accedi', text: 'Inserisci la password', fields: ['Email', 'Password'] })).toContain('microsoft (Microsoft)')
    expect(RESPONSE_SCHEMA.properties.brand.enum).toEqual(expect.arrayContaining(['google', 'microsoft', 'none', 'other']))
  })

  it('tells the model that payment method logos are not the page\'s brand', () => {
    expect(SYSTEM_PROMPT).toMatch(/payment method.*PayPal/i)
  })

  it('truncates long page text', () => {
    const prompt = buildUserPrompt({ title: '', text: 'x'.repeat(10_000), fields: [] })
    expect(prompt.match(/x{2,}/g)?.[0]).toHaveLength(2000)
  })
})

describe('ai-brand-imitation rule', () => {
  it('flags a logo-only imitation with credentials', () => {
    const verdict = evaluate({ ...logoOnlyKit, ai: ai() })
    expect(verdict.signals.map((s) => s.id)).toEqual(['ai-brand-imitation'])
    expect(verdict.score).toBe(30)
  })

  it('weighs less without credentials and ignores low confidence', () => {
    expect(aiBrandImitation({ ...logoOnlyKit, ai: ai({ asksForCredentials: false }) })?.weight).toBe(10)
    expect(aiBrandImitation({ ...logoOnlyKit, ai: ai({ confidence: 0.4 }) })).toBeNull()
  })

  // reservation.phi-hotels.com (24 Dec 2026): a purchase confirmation with nothing to type in
  // was reported as a PayPal sign-in page.
  it('does not trust the model about credentials when the page shows no field for them', () => {
    const facts: Facts = {
      ...logoOnlyKit,
      page: { ...logoOnlyKit.page!, hasVisibleCredentialField: false },
      ai: ai({ brandId: 'paypal' }),
    }
    expect(aiBrandImitation(facts)?.weight).toBe(10)
    expect(aiBrandImitation(facts)?.message).not.toMatch(/sign-in/)
    expect(evaluate(facts).level).toBe('safe')
  })

  it('never fires on the brand’s own domains', () => {
    expect(aiBrandImitation({ ...googleSignIn, ai: ai({ url: googleSignIn.page!.url, brandId: 'google' }) })).toBeNull()
  })

  it('does not count a brand the rules already found', () => {
    const facts = { ...googleCloudInvitation, ai: ai({ url: googleCloudInvitation.page!.url, brandId: 'google' }) }
    expect(aiBrandImitation(facts)).toBeNull()
  })

  it('ignores a result for another page of the same tab', () => {
    expect(aiBrandImitation({ ...logoOnlyKit, ai: ai({ url: 'https://secure-portal-login.com/other' }) })).toBeNull()
  })
})

describe('shouldRunAi', () => {
  const safe = evaluate(logoOnlyKit)

  it('runs on an unsettled login page when enabled', () => {
    expect(shouldRunAi(logoOnlyKit, safe, ON)).toBe(true)
  })

  it('does not run when disabled, already analyzed, official, trusted or already phishing', () => {
    expect(shouldRunAi(logoOnlyKit, safe, DEFAULT_SETTINGS)).toBe(false)
    expect(shouldRunAi({ ...logoOnlyKit, ai: ai() }, safe, ON)).toBe(false)
    expect(shouldRunAi(googleSignIn, evaluate(googleSignIn), ON)).toBe(false)
    expect(shouldRunAi(logoOnlyKit, safe, { ...ON, trustedDomains: ['secure-portal-login.com'] })).toBe(false)
    expect(shouldRunAi(googleCloudInvitation, evaluate(googleCloudInvitation), ON)).toBe(false)
  })

  it('waits until a hidden login form is shown', () => {
    const hidden = { ...logoOnlyKit, page: { ...logoOnlyKit.page!, hasVisibleCredentialField: false } }
    expect(shouldRunAi(hidden, evaluate(hidden), ON)).toBe(false)
  })

  it('runs on an ordinary login too: the logo may name a brand the text does not', () => {
    expect(shouldRunAi(forumLogin, evaluate(forumLogin), ON)).toBe(true)
  })
})
