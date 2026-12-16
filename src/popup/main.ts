import { registrableDomain } from '../shared/domain'
import type { Message, VerdictResponse } from '../shared/messages'
import { loadSettings, saveSettings, trustDomain } from '../shared/settings'
import type { Level, Verdict } from '../shared/types'

const LABEL: Record<Level, string> = {
  safe: 'No phishing signals found',
  suspicious: 'Suspicious page',
  phishing: 'Phishing: do not enter your data',
}

const $ = (id: string) => document.getElementById(id) as HTMLElement

async function main(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) return

  const { verdict, facts } = (await chrome.runtime.sendMessage({
    type: 'get-verdict',
    tabId: tab.id,
  } satisfies Message)) as VerdictResponse

  if (!verdict) {
    $('level').textContent = 'This page was not analyzed (reload it to scan).'
    return
  }

  document.body.dataset.level = verdict.level
  $('level').textContent = LABEL[verdict.level]
  $('score').textContent = `score ${verdict.score}`

  const list = $('signals')
  for (const signal of verdict.signals) {
    const li = document.createElement('li')
    li.textContent = `+${signal.weight} ${signal.message}`
    list.append(li)
  }

  const d = facts?.domain
  if (d) {
    $('domain').textContent = d.error
      ? `${d.domain}: lookup failed (${d.error})`
      : `${d.domain}: ${d.ageDays ?? '?'} days old${d.registrar ? `, ${d.registrar}` : ''}`
  }

  const dns = facts?.dns
  if (dns) {
    const mx = dns.mx.filter((r) => r.host).map((r) => r.host)
    $('dns').textContent = dns.error
      ? `DNS: lookup failed (${dns.error})`
      : `NS: ${dns.ns.join(', ') || 'none'} · MX: ${mx.join(', ') || 'none'}`
  }

  if (facts?.page) setupTrustButton(facts.page.hostname, verdict)
}

/**
 * Trusting needs two clicks, and the confirmation repeats the warning on flagged pages:
 * phishing pages often tell victims to "allow" or "trust" something to continue.
 */
function setupTrustButton(hostname: string, verdict: Verdict): void {
  const button = $('trust') as HTMLButtonElement
  const domain = registrableDomain(hostname)
  button.hidden = false

  if (verdict.trusted) {
    button.textContent = `Stop trusting ${domain}`
    button.onclick = async () => {
      const settings = await loadSettings()
      await saveSettings({ ...settings, trustedDomains: settings.trustedDomains.filter((x) => x !== domain) })
      window.close()
    }
    return
  }

  button.textContent = `Trust ${domain}`
  button.onclick = () => {
    button.classList.add('danger')
    button.textContent =
      verdict.level === 'safe'
        ? `Confirm: trust ${domain}`
        : `This page looks like ${verdict.level}. Trust ${domain} anyway?`
    button.onclick = async () => {
      await trustDomain(hostname)
      window.close()
    }
  }
}

$('options').addEventListener('click', () => void chrome.runtime.openOptionsPage())

void main()
