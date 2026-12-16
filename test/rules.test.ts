import { describe, expect, it } from 'vitest'
import { evaluate } from '../src/rules'
import type { Facts } from '../src/shared/types'
import { forumLogin, googleCloudInvitation, googleCloudInvitationShell, googleSignIn } from './fixtures/pages'

const ids = (facts: Facts) => evaluate(facts).signals.map((s) => s.id)

describe('evaluate', () => {
  it('flags googlecloudinvitation.com as phishing', () => {
    const verdict = evaluate(googleCloudInvitation)
    expect(verdict.level).toBe('phishing')
    expect(ids(googleCloudInvitation)).toEqual([
      'brand-in-domain',
      'domain-age',
      'credential-form-on-brand',
      'exfil-in-code',
    ])
  })

  it('flags the kit as phishing from domain signals alone, before the form renders', () => {
    expect(evaluate(googleCloudInvitationShell).level).toBe('phishing')
  })

  it('adds the network signal when the page calls Telegram', () => {
    const facts: Facts = {
      ...googleCloudInvitation,
      network: { exfilRequests: ['https://api.telegram.org/botXXX/sendMessage'] },
    }
    expect(ids(facts)).toContain('exfil-request')
  })

  it('does not flag the real Google sign-in page', () => {
    expect(evaluate(googleSignIn)).toMatchObject({ level: 'safe', score: 0 })
  })

  it('does not flag an ordinary login on an old domain', () => {
    expect(evaluate(forumLogin)).toMatchObject({ level: 'safe', score: 0 })
  })
})
