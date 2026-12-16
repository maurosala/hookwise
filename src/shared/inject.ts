/**
 * Chrome injects content scripts only into pages loaded after install. Tabs that were
 * already open (or open when the extension updates) need it injected by hand.
 * The file names come from the built manifest, so they stay right after every build.
 */
export async function injectContentScript(tabId: number): Promise<boolean> {
  const files = chrome.runtime.getManifest().content_scripts?.flatMap((cs) => cs.js ?? []) ?? []
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files })
    return true
  } catch {
    return false // chrome://, Web Store, PDF viewer...: no script allowed there
  }
}

export async function injectIntoOpenTabs(): Promise<void> {
  const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] })
  await Promise.all(tabs.map((t) => (t.id === undefined ? false : injectContentScript(t.id))))
}

export const isWebUrl = (url: string | undefined): boolean => /^https?:\/\//.test(url ?? '')
