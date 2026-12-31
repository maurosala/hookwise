import { withoutAppStoreNames } from '../shared/appStores'
import { brandsInText } from '../shared/domain'
import { splitPaymentMentions } from '../shared/payments'
import { stripRecaptchaNotice } from '../shared/recaptcha'
import { splitSsoMentions } from '../shared/sso'

const TEXT_SAMPLE = 5_000

export interface BrandMentions {
  /** Brands named outside single sign-on buttons, payment methods and app store badges. */
  brands: string[]
  ssoBrands: string[]
  paymentBrands: string[]
}

/** Brands named in a title and in the visible text of an element, sorted by what they are there for. */
export function readBrandMentions(title: string, root: HTMLElement | null): BrandMentions {
  // Before the cut, which could otherwise leave half a notice ending in "Google".
  const sample = stripRecaptchaNotice(root?.innerText ?? '').slice(0, TEXT_SAMPLE)
  // Whitespace normalized like the button labels, so a label found here can be removed from it.
  // The line break keeps the title apart from the lists of payment methods in the body.
  const text = [title, sample].map(normalizeSpace).join('\n')
  const sso = splitSsoMentions(text, root ? buttonLabels(root) : [])
  const payments = splitPaymentMentions(sso.text)
  return {
    brands: brandsInText(withoutAppStoreNames(payments.text)).map((b) => b.id),
    ssoBrands: sso.ssoBrands,
    paymentBrands: payments.paymentBrands,
  }
}

export const normalizeSpace = (text: string): string => text.replace(/\s+/g, ' ')

/** Visible labels of buttons, with the same whitespace as body.innerText, for SSO detection. */
function buttonLabels(root: ParentNode): string[] {
  return [...root.querySelectorAll<HTMLElement>('button, [role=button], input[type=button], input[type=submit]')]
    .map((el) => normalizeSpace(el instanceof HTMLInputElement ? el.value : el.innerText).trim())
    .filter((label) => label.length > 0 && label.length <= 40)
}
