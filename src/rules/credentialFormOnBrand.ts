import { brandById } from '../shared/brands'
import { brandsInHostname, isOfficialHost } from '../shared/domain'
import type { Rule } from '../shared/types'

/** A password field on a page that talks about a brand, outside that brand's domains. */
export const credentialFormOnBrand: Rule = ({ page }) => {
  if (!page?.hasPasswordField || isOfficialHost(page.hostname)) return null
  const ids = new Set([...page.brandMentions, ...brandsInHostname(page.hostname).map((b) => b.id)])
  if (ids.size === 0) return null
  const names = [...ids].map((id) => brandById(id)?.name ?? id)
  return {
    id: 'credential-form-on-brand',
    weight: 30,
    message: `Asks for a password while presenting itself as ${names.join(', ')}`,
  }
}
