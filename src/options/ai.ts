import { AI_OPTIONS } from '../shared/ai'
import { loadSettings, saveSettings } from '../shared/settings'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

const STATUS: Record<LanguageModelAvailability | 'missing', string> = {
  missing: 'This version of Chrome has no on-device AI. Hookwise keeps working with its rules.',
  unavailable:
    'This device cannot run Chrome’s on-device AI (it needs 22 GB of free disk and a GPU with more than 4 GB of memory, or 16 GB of RAM). Hookwise keeps working with its rules.',
  downloadable: 'The AI model is not on this computer yet. Chrome downloads it once (a few GB, on an unmetered network).',
  downloading: 'Chrome is downloading the AI model…',
  available: 'The AI model is ready on this computer.',
}

async function availability(): Promise<LanguageModelAvailability | 'missing'> {
  if (typeof LanguageModel === 'undefined') return 'missing'
  try {
    return await LanguageModel.availability(AI_OPTIONS)
  } catch {
    return 'unavailable'
  }
}

async function render(): Promise<void> {
  const state = await availability()
  const { aiEnabled } = await loadSettings()
  // The model may already be on the computer (another extension or site downloaded it):
  // then there is no download button, so say clearly that the switch below is still off.
  $('ai-status').textContent =
    state === 'available' && !aiEnabled
      ? 'The AI model is ready on this computer, but Hookwise is not using it yet. Turn it on below.'
      : STATUS[state]
  $('ai-enable').hidden = state !== 'downloadable' && state !== 'downloading'
  $('ai-toggle-row').hidden = state !== 'available'
  $<HTMLInputElement>('ai-toggle').checked = aiEnabled
}

/** Must run inside the click handler: Chrome requires a user gesture to start the download. */
async function download(): Promise<void> {
  const button = $<HTMLButtonElement>('ai-enable')
  const bar = $('ai-progress')
  button.disabled = true
  bar.hidden = false
  try {
    const session = await LanguageModel.create({
      ...AI_OPTIONS,
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          ;(bar.firstElementChild as HTMLElement).style.width = `${Math.round(e.loaded * 100)}%`
          $('ai-status').textContent = `Downloading the AI model… ${Math.round(e.loaded * 100)}%`
        })
      },
    })
    session.destroy()
    await saveSettings({ ...(await loadSettings()), aiEnabled: true })
  } catch (err) {
    $('ai-status').textContent = `The download did not complete: ${err instanceof Error ? err.message : String(err)}. Try again later.`
    button.disabled = false
    return
  } finally {
    bar.hidden = true
  }
  await render()
}

export function setupAiSection(): void {
  $('ai-enable').addEventListener('click', () => void download())
  $<HTMLInputElement>('ai-toggle').addEventListener('change', async (e) => {
    await saveSettings({ ...(await loadSettings()), aiEnabled: (e.target as HTMLInputElement).checked })
    await render()
  })
  void render()
}
