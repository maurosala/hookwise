import { brandById } from '../shared/brands'
import { registrableDomain } from '../shared/domain'
import { injectContentScript, isWebUrl } from '../shared/inject'
import type { Message, TabMessage, VerdictResponse } from '../shared/messages'
import { loadSettings, saveSettings, trustDomain } from '../shared/settings'
import type { Facts, Level, Verdict } from '../shared/types'

const LABEL: Record<Level, string> = {
  safe: 'No phishing signals found',
  suspicious: 'Suspicious page',
  phishing: 'Phishing: do not enter your data',
}

const $ = (id: string) => document.getElementById(id) as HTMLElement

const RESCAN_TIMEOUT_MS = 3000
const RESCAN_POLL_MS = 200

const getVerdict = (tabId: number) =>
  chrome.runtime.sendMessage({ type: 'get-verdict', tabId } satisfies Message) as Promise<VerdictResponse>

/**
 * No state for this tab: ask the content script to report again, or inject it if the tab
 * was open before Hookwise was installed or updated. Then wait briefly for the verdict.
 */
async function rescan(tabId: number): Promise<VerdictResponse> {
  const asked = await chrome.tabs
    .sendMessage(tabId, { type: 'rescan' } satisfies TabMessage)
    .then(() => true, () => false)
  if (!asked && !(await injectContentScript(tabId))) return { verdict: null, facts: null }

  const deadline = Date.now() + RESCAN_TIMEOUT_MS
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, RESCAN_POLL_MS))
    const res = await getVerdict(tabId)
    if (res.verdict) return res
  }
  return { verdict: null, facts: null }
}

async function main(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id === undefined) return

  // tab.url is visible for http(s) pages thanks to the host permissions; undefined elsewhere.
  if (!isWebUrl(tab.url)) {
    $('level').textContent = 'Hookwise checks websites only. This is a browser page.'
    return
  }

  let { verdict, facts } = await getVerdict(tab.id)
  if (!verdict) {
    $('level').textContent = 'Scanning this page…'
    ;({ verdict, facts } = await rescan(tab.id))
  }
  if (!verdict) {
    $('level').textContent = 'Hookwise could not scan this page. Reload it and open Hookwise again.'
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

  $('ai').textContent = await aiLine(facts, verdict)

  if (facts?.page) setupTrustButton(facts.page.hostname, verdict)
}

/** What the AI did on this page, or why it did not run. */
async function aiLine(facts: Facts | null, verdict: Verdict): Promise<string> {
  const page = facts?.page
  if (!page) return ''
  const ai = facts.ai
  if (ai && ai.url === page.url) {
    if (ai.error) return `AI: did not run (${ai.error})`
    const brand = ai.brandId ? brandById(ai.brandId)?.name : null
    return brand
      ? `AI: presents itself as ${brand}${ai.asksForCredentials ? ', asks for credentials' : ''} (${Math.round(ai.confidence * 100)}%)${ai.logo ? `. Logo seen: ${ai.logo}` : ''}`
      : 'AI: no known brand recognized'
  }
  const settings = await loadSettings()
  if (!settings.aiEnabled) return 'AI: off. Enable it in Settings to check ambiguous login pages.'
  if (!page.hasPasswordField && !page.hasEmailField) return ''
  if (verdict.level === 'phishing' || verdict.trusted) return ''
  return 'AI: analyzing this page… (keep the tab open; reopen this popup in a few seconds)'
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
