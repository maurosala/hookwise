import { brandsInHostname, isOfficialHost } from '../shared/domain'
import type { Rule } from '../shared/types'

/** "googlecloudinvitation.com": a brand name in a domain that the brand does not own. */
export const brandInDomain: Rule = ({ page }) => {
  if (!page || isOfficialHost(page.hostname)) return null
  const brands = brandsInHostname(page.hostname)
  if (brands.length === 0) return null
  return {
    id: 'brand-in-domain',
    weight: 40,
    message: `Domain contains "${brands.map((b) => b.name).join(', ')}" but is not an official domain`,
  }
}
