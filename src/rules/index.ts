import type { Facts, Level, Rule, Verdict } from '../shared/types'
import { brandInDomain } from './brandInDomain'
import { credentialFormOnBrand } from './credentialFormOnBrand'
import { domainAge } from './domainAge'
import { exfilInCode, exfilRequest } from './exfiltration'
import { externalFormAction } from './externalFormAction'

export const RULES: Rule[] = [
  brandInDomain,
  domainAge,
  credentialFormOnBrand,
  externalFormAction,
  exfilInCode,
  exfilRequest,
]

export const THRESHOLDS = { suspicious: 30, phishing: 60 } as const

export function levelFor(score: number): Level {
  if (score >= THRESHOLDS.phishing) return 'phishing'
  if (score >= THRESHOLDS.suspicious) return 'suspicious'
  return 'safe'
}

export function evaluate(facts: Facts, rules: Rule[] = RULES): Verdict {
  const signals = rules.map((rule) => rule(facts)).filter((s) => s !== null)
  const score = signals.reduce((sum, s) => sum + s.weight, 0)
  return { score, level: levelFor(score), signals }
}
