import { registrableDomain } from '../shared/domain'
import { DEFAULT_SETTINGS, THRESHOLDS, isTrusted, type Sensitivity, type Settings } from '../shared/settings'
import type { Facts, Level, Rule, Verdict } from '../shared/types'
import { aiBrandImitation } from './aiBrandImitation'
import { brandInDomain } from './brandInDomain'
import { credentialFormOnBrand } from './credentialFormOnBrand'
import { noMx, nxDomain, suspiciousNs } from './dnsProfile'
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
  noMx,
  suspiciousNs,
  nxDomain,
  aiBrandImitation,
]

export function levelFor(score: number, sensitivity: Sensitivity = 'normal'): Level {
  const t = THRESHOLDS[sensitivity]
  if (score >= t.phishing) return 'phishing'
  if (score >= t.suspicious) return 'suspicious'
  return 'safe'
}

export function evaluate(facts: Facts, settings: Settings = DEFAULT_SETTINGS, rules: Rule[] = RULES): Verdict {
  if (facts.page && isTrusted(facts.page.hostname, settings)) {
    const domain = registrableDomain(facts.page.hostname)
    return {
      score: 0,
      level: 'safe',
      trusted: true,
      signals: [{ id: 'trusted', weight: 0, message: `You marked ${domain} as trusted` }],
    }
  }
  const signals = rules.map((rule) => rule(facts)).filter((s) => s !== null)
  const score = signals.reduce((sum, s) => sum + s.weight, 0)
  return { score, level: levelFor(score, settings.sensitivity), signals }
}
