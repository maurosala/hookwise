import type { Verdict } from '../shared/types'

const STYLE = {
  safe: { text: '', color: '#2e7d32' },
  suspicious: { text: '?', color: '#ef6c00' },
  phishing: { text: '!', color: '#c62828' },
} as const

/**
 * The verdict can arrive after the user closed the tab (lookups take a moment): Chrome then
 * rejects with "No tab with id". A closed tab has no badge to set, so that is not an error.
 */
export async function showVerdict(tabId: number, verdict: Verdict): Promise<void> {
  const { text, color } = STYLE[verdict.level]
  try {
    await chrome.action.setBadgeText({ tabId, text })
    await chrome.action.setBadgeBackgroundColor({ tabId, color })
  } catch {
    // Tab closed in the meantime.
  }
}
