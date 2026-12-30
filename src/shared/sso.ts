import { BRANDS } from './brands'

/**
 * "Sign in with Google", "Continue with Microsoft", "Accedi con Apple"…: single sign-on
 * buttons. Countless legitimate sites show them; offering to log in with another company's
 * account is not presenting yourself as that company, so these phrases must not count as
 * brand mentions. The same goes for a note about them ("L'accesso con Google, Facebook e
 * Twitter apre una finestra pop-up").
 */
const KEYWORDS = BRANDS.flatMap((b) => b.keywords).join('|')
const BRAND = `(${KEYWORDS})`
const OPTIONAL_ARTICLE = String.raw`(?:(?:your|an?|il tuo|tu|votre|ihrem|ihr)\s+)?`

/** Providers a list may name next to our brands: "Google, Facebook e Twitter". */
const PROVIDER = `(?:${KEYWORDS}|facebook|twitter|x|github|gitlab|linkedin|amazon|yahoo|discord|slack|spid|cie)`
const LIST_SEPARATOR = String.raw`(?:\s*[,/]\s*(?:(?:and|or)\s+)?|\s+(?:and|or|e|o|y|et|ou|und|oder)\s+)`
const AGAIN = String.raw`(?:(?:with|con|avec|mit)\s+)?`
const PROVIDERS = String.raw`${OPTIONAL_ARTICLE}${PROVIDER}\b(?:${LIST_SEPARATOR}${AGAIN}${PROVIDER}\b)*`

const SSO_PATTERNS: RegExp[] = [
  // English: sign in / log in / sign up / continue / register with|using|via X
  String.raw`\b(?:sign|log)[\s-]?(?:in|on|up)\s+(?:with|using|via|through)\s+${PROVIDERS}`,
  String.raw`\b(?:continue|register|connect|login)\s+(?:with|using|via)\s+${PROVIDERS}`,
  // Italian, Spanish, French: verb or noun + con/avec + X
  String.raw`\b(?:accedi|entra|continua|registrati|iscriviti|accesso|login|registrazione)\s+(?:con|tramite)\s+${PROVIDERS}`,
  String.raw`\b(?:inicia(?:r)?\s+sesión|inicio\s+de\s+sesión|continuar|regístrate|registro|acceder|acceso)\s+con\s+${PROVIDERS}`,
  String.raw`\b(?:se\s+connecter|connexion|continuer|s['’]inscrire|inscription)\s+avec\s+${PROVIDERS}`,
  // German: mit X anmelden / fortfahren / registrieren, Anmeldung mit X
  String.raw`\bmit\s+${PROVIDERS}\s+(?:anmelden|einloggen|fortfahren|registrieren)\b`,
  String.raw`\b(?:anmeldung|registrierung|login)\s+mit\s+${PROVIDERS}`,
].map((p) => new RegExp(p, 'giu'))

/** Longest label (in words) still read as a provider button like "G Google" or "Google account". */
const MAX_BUTTON_WORDS = 3
const KEYWORD_RE = new RegExp(String.raw`\b${BRAND}\b`, 'iu')
const ALL_KEYWORDS_RE = new RegExp(KEYWORD_RE, 'giu')

/**
 * A button whose label is little more than a brand name ("Google", "G Google", "Apple ID")
 * is a provider button. Only buttons: a bare "Microsoft" link is typical of a copied footer,
 * which must keep counting.
 */
export function ssoButtonBrand(label: string): string | null {
  const words = label.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0 || words.length > MAX_BUTTON_WORDS) return null
  const keyword = label.match(KEYWORD_RE)?.[1]?.toLowerCase()
  return BRANDS.find((b) => keyword && b.keywords.includes(keyword))?.id ?? null
}

/**
 * Removes single sign-on phrases, and the labels of provider buttons, from the text; returns
 * the brands they named.
 */
export function splitSsoMentions(text: string, buttonLabels: string[] = []): { text: string; ssoBrands: string[] } {
  const found = new Set<string>()
  let rest = text
  for (const label of buttonLabels) {
    const brand = ssoButtonBrand(label)
    if (!brand) continue
    found.add(brand)
    rest = rest.replace(label.trim(), ' ')
  }
  for (const pattern of SSO_PATTERNS) {
    rest = rest.replace(pattern, (match) => {
      for (const [keyword] of match.toLowerCase().matchAll(ALL_KEYWORDS_RE)) {
        const brand = BRANDS.find((b) => b.keywords.includes(keyword))
        if (brand) found.add(brand.id)
      }
      return ' '
    })
  }
  return { text: rest, ssoBrands: [...found] }
}
