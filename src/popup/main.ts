import type { Message, VerdictResponse } from '../shared/messages'
import type { Level } from '../shared/types'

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
}

void main()
