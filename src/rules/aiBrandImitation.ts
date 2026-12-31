import { AI_MIN_CONFIDENCE } from '../shared/ai'
import { brandById } from '../shared/brands'
import { brandsInHostname, isOfficialFor } from '../shared/domain'
import type { Rule } from '../shared/types'

/**
 * Gemini Nano recognized a brand (often from the logo) that the static rules did not find.
 * Only adds evidence: a page cannot talk the model into lowering its score.
 */
export const aiBrandImitation: Rule = ({ page, ai }) => {
  if (!page || !ai || ai.error || ai.url !== page.url || !ai.brandId) return null
  if (ai.confidence < AI_MIN_CONFIDENCE) return null
  const brand = brandById(ai.brandId)
  if (!brand || isOfficialFor(page.hostname, brand)) return null

  // Already counted by brand-in-domain / credential-form-on-brand: do not count it twice.
  const known = new Set([...page.loginBrands, ...brandsInHostname(page.hostname).map((b) => b.id)])
  if (known.has(brand.id)) return null
  // The model saw the logo on a "Sign in with X" button: offering X's login is not imitating X.
  if (page.ssoBrands?.includes(brand.id)) return null

  // The model alone is not enough to call it a sign-in page: it said so of a purchase
  // confirmation (reservation.phi-hotels.com). There must be a field to type credentials in.
  // Nor for the logo of a payment method the page accepts: that is any shop with an account.
  // Nor for a brand the page names away from its login: the logo is that of a product it sells.
  const isIncidental = page.paymentBrands?.includes(brand.id) || page.brandMentions.includes(brand.id)
  const isSignIn = ai.asksForCredentials && page.hasVisibleCredentialField && !isIncidental
  return isSignIn
    ? { id: 'ai-brand-imitation', weight: 30, message: `AI: looks like a ${brand.name} sign-in page on a domain ${brand.name} does not own` }
    : { id: 'ai-brand-imitation', weight: 10, message: `AI: presents itself as ${brand.name} on a domain ${brand.name} does not own` }
}
