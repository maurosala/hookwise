import type { Level } from '../shared/types'

export type WarningView = 'block' | 'banner' | 'none'

/** What the user dismissed during this page visit. */
export interface Dismissed {
  block: boolean
  banner: boolean
}

/**
 * Dismissals are per level: closing the "suspicious" banner must not hide the
 * blocking overlay if more evidence later turns the page into "phishing".
 */
export function decideWarning(level: Level, dismissed: Dismissed): WarningView {
  if (level === 'phishing') return dismissed.block ? 'none' : 'block'
  if (level === 'suspicious') return dismissed.banner || dismissed.block ? 'none' : 'banner'
  return 'none'
}
