import { cachedLookupDomain } from '../lookup/cache'
import { brandsInHostname, isOfficialHost, registrableDomain } from '../shared/domain'
import { EXFIL_URL_FILTERS } from '../shared/exfil'
import type { Message, VerdictResponse } from '../shared/messages'
import { isTrusted, loadSettings, onSettingsChanged, type Settings } from '../shared/settings'
import type { PageFacts } from '../shared/types'
import { showVerdict } from './badge'
import { clearTab, getTabState, trackedTabIds, updateTab, type TabState } from './state'

async function apply(tabId: number, state: Promise<TabState>): Promise<void> {
  await showVerdict(tabId, (await state).verdict)
}

/**
 * RDAP tells the registry which domain we are checking, so look it up only
 * when the page already looks like a login or a brand imitation.
 */
function needsDomainLookup(page: PageFacts, settings: Settings): boolean {
  if (!settings.rdapLookups || isTrusted(page.hostname, settings) || isOfficialHost(page.hostname)) return false
  return page.hasPasswordField || brandsInHostname(page.hostname).length > 0
}

async function onPageFacts(tabId: number, page: PageFacts): Promise<void> {
  const state = updateTab(tabId, (facts) => {
    facts.page = page
  })
  await apply(tabId, state)

  const domain = registrableDomain(page.hostname)
  if ((await state).facts.domain?.domain === domain || !needsDomainLookup(page, await loadSettings())) return
  const domainFacts = await cachedLookupDomain(domain)
  await apply(
    tabId,
    updateTab(tabId, (facts) => {
      facts.domain = domainFacts
    }),
  )
}

chrome.runtime.onMessage.addListener((msg: Message, sender, sendResponse) => {
  if (msg.type === 'page-facts' && sender.tab?.id !== undefined) {
    void onPageFacts(sender.tab.id, msg.facts)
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

// New navigation in the tab: forget what we knew about the previous page.
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === 'loading') void clearTab(tabId)
})
chrome.tabs.onRemoved.addListener((tabId) => void clearTab(tabId))
