import { registrableDomain } from './domain'

export type Sensitivity = 'relaxed' | 'normal' | 'strict'

export interface Settings {
  /** Registrable domains the user trusts: never flagged. */
  trustedDomains: string[]
  sensitivity: Sensitivity
  /** Look up domain age via RDAP (sends the domain to its registry). */
  rdapLookups: boolean
  /** Look up NS and MX via DNS-over-HTTPS (sends the domain to the DoH resolver). */
  dnsLookups: boolean
  /** Analyze ambiguous login pages with on-device Gemini Nano. Off until the user enables it. */
  aiEnabled: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  trustedDomains: [],
  sensitivity: 'normal',
  rdapLookups: true,
  dnsLookups: true,
  aiEnabled: false,
}

/** Score thresholds per sensitivity. Lower numbers flag pages sooner. */
export const THRESHOLDS: Record<Sensitivity, { suspicious: number; phishing: number }> = {
  relaxed: { suspicious: 40, phishing: 80 },
  normal: { suspicious: 30, phishing: 60 },
  strict: { suspicious: 20, phishing: 45 },
}

/** "https://Login.Example.co.uk/x" or "login.example.co.uk" -> "example.co.uk". Null if not a domain. */
export function normalizeDomain(input: string): string | null {
  const raw = input.trim().toLowerCase()
  if (!raw) return null
  let host: string
  try {
    host = new URL(raw.includes('://') ? raw : `https://${raw}`).hostname
  } catch {
    return null
  }
  if (!host.includes('.')) return null
  return registrableDomain(host)
}

export function isTrusted(hostname: string, settings: Settings): boolean {
  return settings.trustedDomains.includes(registrableDomain(hostname))
}

// chrome.storage.sync follows the user across their Chrome profiles.
const KEY = 'settings'

export async function loadSettings(): Promise<Settings> {
  const stored = (await chrome.storage.sync.get(KEY))[KEY] as Partial<Settings> | undefined
  return { ...DEFAULT_SETTINGS, ...stored }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: settings })
}

export async function trustDomain(hostname: string): Promise<void> {
  const settings = await loadSettings()
  const domain = registrableDomain(hostname)
  if (settings.trustedDomains.includes(domain)) return
  await saveSettings({ ...settings, trustedDomains: [...settings.trustedDomains, domain].sort() })
}

export function onSettingsChanged(listener: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[KEY]
    if (area === 'sync' && change) listener({ ...DEFAULT_SETTINGS, ...(change.newValue as Partial<Settings>) })
  })
}
