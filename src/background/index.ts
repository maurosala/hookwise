import { cachedLookupDns, cachedLookupDomain } from '../lookup/cache'
import { brandsInHostname, isOfficialHost, isPublicHost, registrableDomain } from '../shared/domain'
import { EXFIL_URL_FILTERS } from '../shared/exfil'
import { injectIntoOpenTabs } from '../shared/inject'
import type { Message, TabMessage, VerdictResponse } from '../shared/messages'
import { isTrusted, loadSettings, onSettingsChanged, type Settings } from '../shared/settings'
import type { AiFacts, PageFacts } from '../shared/types'
import { maybeRunAi, takePending } from './ai'
import { showVerdict } from './badge'
import { clearTab, getTabState, trackedTabIds, updateTab, type TabState } from './state'

async function apply(tabId: number, state: Promise<TabState>): Promise<void> {
  const resolved = await state
  await showVerdict(tabId, resolved.verdict)
  // The in-page warning works even when the toolbar icon is not pinned.
  // Fails harmlessly on pages without our content script (chrome://, Web Store).
  await chrome.tabs.sendMessage(tabId, { type: 'verdict', verdict: resolved.verdict } satisfies TabMessage).catch(() => {})
  void maybeRunAi(tabId, resolved, saveAiResult)
}

/** Stores the AI result only if the tab is still on the page that was analyzed. */
function saveAiResult(tabId: number, result: AiFacts): Promise<void> {
  return apply(
    tabId,
    updateTab(tabId, (f) => {
      if (f.page?.url === result.url) f.ai = result
    }),
  )
}

/** "Back to safety": previous page if there is one, otherwise a new tab page. */
async function leavePage(tabId: number): Promise<void> {
  try {
    await chrome.tabs.goBack(tabId)
  } catch {
    // No history, or the tab was closed right after the click: then there is nothing to do.
    await chrome.tabs.update(tabId, { url: 'chrome://newtab' }).catch(() => {})
  }
}

/**
 * RDAP and DoH tell a third party (registry, DNS resolver) which domain we are checking,
 * so look it up only when the page already looks like a login or a brand imitation.
 */
function worthLookingUp(page: PageFacts, settings: Settings): boolean {
  // Local and intranet names are unknown to public DNS and registries: nothing to learn, and
  // asking would leak internal hostnames to third parties.
  if (!isPublicHost(page.hostname)) return false
  if (isTrusted(page.hostname, settings) || isOfficialHost(page.hostname)) return false
  return page.hasPasswordField || brandsInHostname(page.hostname).length > 0
}

async function onPageFacts(tabId: number, page: PageFacts): Promise<void> {
  const state = updateTab(tabId, (facts) => {
    facts.page = page
  })
  await apply(tabId, state)

  const settings = await loadSettings()
  if (!worthLookingUp(page, settings)) return
  const { facts } = await state
  const domain = registrableDomain(page.hostname)

  const lookups: Promise<void>[] = []
  if (settings.rdapLookups && facts.domain?.domain !== domain) {
    lookups.push(
      cachedLookupDomain(domain).then((domainFacts) =>
        apply(tabId, updateTab(tabId, (f) => void (f.domain = domainFacts))),
      ),
    )
  }
  if (settings.dnsLookups && facts.dns?.domain !== domain) {
    lookups.push(
      cachedLookupDns(domain).then((dnsFacts) => apply(tabId, updateTab(tabId, (f) => void (f.dns = dnsFacts)))),
    )
  }
  await Promise.all(lookups)
}

chrome.runtime.onMessage.addListener((msg: Message, sender, sendResponse) => {
  if (msg.type === 'page-facts' && sender.tab?.id !== undefined) {
    void onPageFacts(sender.tab.id, msg.facts)
    return false
  }
  if (msg.type === 'leave-page' && sender.tab?.id !== undefined) {
    void leavePage(sender.tab.id)
    return false
  }
  if (msg.type === 'get-verdict') {
    void getTabState(msg.tabId).then((s) =>
      sendResponse({ verdict: s?.verdict ?? null, facts: s?.facts ?? null } satisfies VerdictResponse),
    )
    return true // keep the channel open for the async response
  }
  return false
})

// Observe only: MV3 does not let extensions block with webRequest, and we only need the evidence.
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return
    void apply(
      details.tabId,
      updateTab(details.tabId, (facts) => {
        if (!facts.network.exfilRequests.includes(details.url)) facts.network.exfilRequests.push(details.url)
      }),
    )
  },
  { urls: EXFIL_URL_FILTERS },
)

// Trusting a site or changing sensitivity takes effect on open tabs at once.
onSettingsChanged(() => {
  void trackedTabIds().then((ids) => Promise.all(ids.map((id) => apply(id, updateTab(id)))))
})

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Tabs already open get no content script from Chrome: inject it so they are protected too.
  void injectIntoOpenTabs()
  // First install: explain the warnings and suggest pinning the icon.
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    void chrome.tabs.create({ url: chrome.runtime.getURL('src/welcome/index.html') })
  }
})

// The AI can only look at the visible tab: run the analysis that was waiting for this one.
chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (!takePending(tabId)) return
  void getTabState(tabId).then((s) => s && maybeRunAi(tabId, s, saveAiResult))
})

// New navigation in the tab: forget what we knew about the previous page.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') void clearTab(tabId)
})
chrome.tabs.onRemoved.addListener((tabId) => void clearTab(tabId))
