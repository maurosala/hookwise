/**
 * Endpoints that phishing kits use to send stolen data straight to the operator.
 * A login page has no legitimate reason to call them from the browser.
 */
export const EXFIL_URL_FILTERS: string[] = [
  '*://api.telegram.org/*',
  '*://discord.com/api/webhooks/*',
  '*://discordapp.com/api/webhooks/*',
]

/** The same endpoints as plain-text patterns, searched inside page scripts. */
export const EXFIL_CODE_PATTERNS: RegExp[] = [
  /api\.telegram\.org\/bot/i,
  /discord(?:app)?\.com\/api\/webhooks/i,
]
