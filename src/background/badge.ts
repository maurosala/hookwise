import type { Verdict } from '../shared/types'

const STYLE = {
  safe: { text: '', color: '#2e7d32' },
  suspicious: { text: '?', color: '#ef6c00' },
  phishing: { text: '!', color: '#c62828' },
} as const

export async function showVerdict(tabId: number, verdict: Verdict): Promise<void> {
  const { text, color } = STYLE[verdict.level]
  await chrome.action.setBadgeText({ tabId, text })
  await chrome.action.setBadgeBackgroundColor({ tabId, color })
}
