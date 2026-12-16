import type { Rule } from '../shared/types'

/** The credential form posts to a different domain than the page. */
export const externalFormAction: Rule = ({ page }) => {
  if (!page?.hasPasswordField || page.externalFormActions.length === 0) return null
  return {
    id: 'external-form-action',
    weight: 20,
    message: `Credential form posts to ${page.externalFormActions.join(', ')}`,
  }
}
