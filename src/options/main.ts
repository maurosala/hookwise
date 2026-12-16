import {
  THRESHOLDS,
  loadSettings,
  normalizeDomain,
  saveSettings,
  type Sensitivity,
  type Settings,
} from '../shared/settings'
import { setupAiSection } from './ai'

const LABELS: Record<Sensitivity, { name: string; help: string }> = {
  relaxed: { name: 'Relaxed', help: 'Fewer warnings, may miss some attacks' },
  normal: { name: 'Normal', help: 'Recommended' },
  strict: { name: 'Strict', help: 'Warns sooner, more false alarms' },
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

let settings: Settings
let statusTimer: ReturnType<typeof setTimeout> | undefined

async function update(change: Partial<Settings>): Promise<void> {
  // Merge with what is stored: the AI section and the popup save settings too.
  settings = { ...(await loadSettings()), ...change }
  await saveSettings(settings)
  render()
  $('status').textContent = 'Saved'
  clearTimeout(statusTimer)
  statusTimer = setTimeout(() => ($('status').textContent = ''), 1500)
}

function renderSensitivity(): void {
  const box = $('sensitivity')
  box.replaceChildren(
    ...(Object.keys(LABELS) as Sensitivity[]).map((level) => {
      const label = document.createElement('label')
      const input = Object.assign(document.createElement('input'), {
        type: 'radio',
        name: 'sensitivity',
        value: level,
        checked: settings.sensitivity === level,
      })
      input.addEventListener('change', () => void update({ sensitivity: level }))
      const t = THRESHOLDS[level]
      const text = document.createElement('span')
      text.innerHTML = `<strong></strong><small></small>`
      text.querySelector('strong')!.textContent = LABELS[level].name
      text.querySelector('small')!.textContent =
        `${LABELS[level].help} · suspicious ≥ ${t.suspicious}, phishing ≥ ${t.phishing}`
      label.append(input, text)
      return label
    }),
  )
}

function renderTrusted(): void {
  const list = $('trusted')
  list.replaceChildren(
    ...settings.trustedDomains.map((domain) => {
      const li = document.createElement('li')
      const name = Object.assign(document.createElement('span'), { textContent: domain })
      const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Remove' })
      remove.addEventListener('click', () => {
        void update({ trustedDomains: settings.trustedDomains.filter((d) => d !== domain) })
      })
      li.append(name, remove)
      return li
    }),
  )
  $('trusted-empty').hidden = settings.trustedDomains.length > 0
}

function render(): void {
  renderSensitivity()
  $<HTMLInputElement>('rdap').checked = settings.rdapLookups
  $<HTMLInputElement>('dns').checked = settings.dnsLookups
  renderTrusted()
}

$('add-form').addEventListener('submit', (e) => {
  e.preventDefault()
  const input = $<HTMLInputElement>('add-input')
  const error = $('add-error')
  const domain = normalizeDomain(input.value)
  if (!domain) {
    error.textContent = `"${input.value}" is not a valid domain`
    error.hidden = false
    return
  }
  error.hidden = true
  input.value = ''
  if (!settings.trustedDomains.includes(domain)) {
    void update({ trustedDomains: [...settings.trustedDomains, domain].sort() })
  }
})

$<HTMLInputElement>('rdap').addEventListener('change', (e) => {
  void update({ rdapLookups: (e.target as HTMLInputElement).checked })
})

$<HTMLInputElement>('dns').addEventListener('change', (e) => {
  void update({ dnsLookups: (e.target as HTMLInputElement).checked })
})

setupAiSection()

void loadSettings().then((s) => {
  settings = s
  render()
})
