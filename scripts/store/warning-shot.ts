// Store screenshot harness: mounts the real in-page warning, with the verdict the real rules
// give, over a local test page. Loaded by scripts/store-assets.mjs, never shipped.
import { PageWarning } from '../../src/content/warning'
import { evaluate } from '../../src/rules'
import type { Facts } from '../../src/shared/types'
import { googleCloudInvitation } from '../../test/fixtures/pages'

const logoOnlyKit: Facts = {
  page: {
    url: 'https://secure-portal-login.com/',
    hostname: 'secure-portal-login.com',
    title: 'Sign in to your account',
    hasPasswordField: true,
    hasEmailField: true,
    hasVisibleCredentialField: true,
    brandMentions: [],
    externalFormActions: [],
    exfilCodeHits: [],
  },
  network: { exfilRequests: [] },
  ai: { url: 'https://secure-portal-login.com/', brandId: 'microsoft', asksForCredentials: true, confidence: 0.9 },
}

const view = new URLSearchParams(location.search).get('view')
const facts = view === 'banner' ? logoOnlyKit : googleCloudInvitation
const warning = new PageWarning(facts.page!.hostname)
warning.setBrandMentions(facts.page!.brandMentions)
warning.update(evaluate(facts))
// The warning focuses its main button for keyboard users; a screenshot needs no focus ring.
const root = (warning as unknown as { root: ShadowRoot }).root
;(root.activeElement as HTMLElement | null)?.blur()

if (view === 'banner') {
  // Open the "Why?" details, as a user who wants to know would. The shadow root is closed:
  // reached above through the instance (TS-private field, fine for a screenshot harness).
  root.querySelector<HTMLButtonElement>('button.link')?.click()
}
