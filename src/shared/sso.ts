import { BRANDS } from './brands'

/**
 * "Sign in with Google", "Continue with Microsoft", "Accedi con Apple"…: single sign-on
 * buttons. Countless legitimate sites show them; offering to log in with another company's
 * account is not presenting yourself as that company, so these phrases must not count as
 * brand mentions.
 */
const KEYWORDS = BRANDS.flatMap((b) => b.keywords).join('|')
const BRAND = `(${KEYWORDS})`
const OPTIONAL_ARTICLE = String.raw`(?:(?:your|an?|il tuo|tu|votre|ihrem|ihr)\s+)?`

const SSO_PATTERNS: RegExp[] = [
  // English: sign in / log in / sign up / continue / register with|using|via X
  String.raw`\b(?:sign|log)\s?(?:in|on|up)\s+(?:with|using|via|through)\s+${OPTIONAL_ARTICLE}${BRAND}\b`,
  String.raw`\b(?:continue|register|connect|login)\s+(?:with|using|via)\s+${OPTIONAL_ARTICLE}${BRAND}\b`,
  // Italian, Spanish, French: verb + con/avec + X
  String.raw`\b(?:accedi|entra|continua|registrati|iscriviti)\s+con\s+${OPTIONAL_ARTICLE}${BRAND}\b`,
  String.raw`\b(?:inicia(?:r)?\s+sesión|continuar|regístrate|acceder)\s+con\s+${OPTIONAL_ARTICLE}${BRAND}\b`,
  String.raw`\b(?:se\s+connecter|connexion|continuer|s['’]inscrire)\s+avec\s+${OPTIONAL_ARTICLE}${BRAND}\b`,
  // German: mit X anmelden / fortfahren / registrieren
  String.raw`\bmit\s+${OPTIONAL_ARTICLE}${BRAND}\s+(?:anmelden|einloggen|fortfahren|registrieren)\b`,
].map((p) => new RegExp(p, 'giu'))

/** Removes single sign-on phrases from the text and returns the brands they named. */
export function splitSsoMentions(text: string): { text: string; ssoBrands: string[] } {
  const found = new Set<string>()
  let rest = text
  for (const pattern of SSO_PATTERNS) {
    rest = rest.replace(pattern, (...args: unknown[]) => {
      const keyword = String(args[1]).toLowerCase()
      const brand = BRANDS.find((b) => b.keywords.includes(keyword))
      if (brand) found.add(brand.id)
      return ' '
    })
  }
  return { text: rest, ssoBrands: [...found] }
}
