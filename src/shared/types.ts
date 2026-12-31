/** What the content script sees in the page DOM. */
export interface PageFacts {
  url: string
  hostname: string
  title: string
  hasPasswordField: boolean
  hasEmailField: boolean
  /** A password or email field is on screen now, not in a login form the page keeps hidden. */
  hasVisibleCredentialField: boolean
  /** The page asks for a password now, or at the next step of the login on screen. */
  asksForPassword: boolean
  /** Brands the page asks that password in the name of: named next to the login, or on a page that is little more than a login. */
  loginBrands: string[]
  /** Brand ids anywhere in the title and visible text, products and news included, outside single sign-on buttons and payment methods. */
  brandMentions: string[]
  /** Brands named only by "Sign in with X" buttons: not imitation, so rules ignore them. */
  ssoBrands?: string[]
  /** Brands named as a way to pay ("Pay with PayPal"): weak evidence at most. */
  paymentBrands?: string[]
  /** Domains that a credential form posts to, when different from the page's own. */
  externalFormActions: string[]
  /** Exfiltration patterns found inside same-origin scripts (e.g. "api.telegram.org/bot"). */
  exfilCodeHits: string[]
}

/** What the service worker observes on the network for the tab. */
export interface NetworkFacts {
  /** Requests to known exfiltration endpoints made by the page. */
  exfilRequests: string[]
}

/** What the RDAP lookup returns for the registrable domain. */
export interface DomainFacts {
  domain: string
  ageDays?: number
  registrar?: string
  error?: string
}

export interface MxRecord {
  priority: number
  /** Empty string for a null MX ("0 ."). */
  host: string
}

/** What the DNS-over-HTTPS lookup returns for the registrable domain. */
export interface DnsFacts {
  domain: string
  ns: string[]
  mx: MxRecord[]
  error?: string
}

/** What Gemini Nano saw in the page (text + screenshot). */
export interface AiFacts {
  /** URL analyzed: the result is not reused for another page in the same tab. */
  url: string
  /** Known brand id the page presents itself as, or null. */
  brandId: string | null
  asksForCredentials: boolean
  confidence: number
  /** What the model saw as the logo, before naming the brand. */
  logo?: string
  error?: string
}

export interface Facts {
  page?: PageFacts
  network: NetworkFacts
  domain?: DomainFacts
  dns?: DnsFacts
  ai?: AiFacts
}

/** One piece of evidence. weight > 0 pushes toward phishing. */
export interface Signal {
  id: string
  weight: number
  message: string
}

export type Rule = (facts: Facts) => Signal | null

export type Level = 'safe' | 'suspicious' | 'phishing'

export interface Verdict {
  score: number
  level: Level
  signals: Signal[]
  /** The user trusts this domain: rules were skipped. */
  trusted?: boolean
}
