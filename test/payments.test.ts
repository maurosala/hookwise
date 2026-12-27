// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { collectPageFacts } from '../src/content/collect'
import { evaluate } from '../src/rules'
import { aiBrandImitation } from '../src/rules/aiBrandImitation'
import { splitPaymentMentions } from '../src/shared/payments'

function factsOf(url: string, title: string, body: string) {
  document.title = title
  document.body.innerHTML = body
  return { ...collectPageFacts(document, new URL(url) as unknown as Location), exfilCodeHits: [] }
}

const LOGIN = '<form><input type="email"><input type="password"><button>Log in</button></form>'
const network = { exfilRequests: [] }

// Trimmed from https://www.mediaworld.it/it/checkout/login (27 Dec 2026): email first, with the
// password field still hidden, and the accepted payment methods as footer links.
const MEDIAWORLD = `
  <h2>Già registrato?</h2>
  <form><input type="text" name="userName__input"> <button>Continua</button>
    <div style="display:none"><input type="password" name="password__input"></div></form>
  <button>Continua con Google</button> <button>Continua con Apple</button>
  <footer><h4>Pagamento</h4>
    <a>VISA</a> <a>American Express</a> <a>Paypal</a> <a>Postepay</a> <a>Visa Electron</a>
    <a>Mastercard</a> <a>Maestro</a> <a>Findomestic</a> <a>Bonifico</a>
    <a>Pagamento in negozio</a> <a>Klarna</a>
    <a>Badge Apple Store</a> <a>Badge Play Store</a></footer>`

describe('payment methods', () => {
  it('does not take a shop that accepts PayPal as presenting itself as PayPal', () => {
    for (const offer of [
      '<p>Pay with PayPal</p>',
      '<p>Pay securely in 3 instalments with PayPal</p>',
      '<p>We accept Visa, Mastercard, PayPal and Apple Pay</p>',
      '<ul><li>Credit card</li> <li>PayPal</li> <li>Bank transfer</li></ul>',
    ]) {
      const page = factsOf('https://shop.example.org/checkout', 'Checkout', `${offer}${LOGIN}`)
      expect(page.brandMentions, offer).toEqual([])
      expect(evaluate({ page, network }).level, offer).toBe('safe')
    }
  })

  it('does not take the payment methods in the footer of a shop login as imitation', () => {
    const page = factsOf('https://www.mediaworld.it/it/checkout/login', 'Login — MediaWorld', MEDIAWORLD)
    expect(page.brandMentions).toEqual([])
    expect(evaluate({ page, network }).level).toBe('safe')
  })

  it('recognizes common wordings in several languages', () => {
    for (const text of [
      'Checkout with PayPal',
      'Buy now with Google Pay',
      'Pay using your PayPal account',
      'Paga con PayPal',
      'Pagamenti sicuri con PayPal',
      'Accettiamo PayPal',
      'Carta di credito o PayPal',
      'Pagar con PayPal',
      'Payer avec PayPal',
      'Mit PayPal bezahlen',
      'Visa / Mastercard / Apple Pay / Google Pay',
    ]) {
      const { text: rest, paymentBrands } = splitPaymentMentions(text)
      expect(paymentBrands.length, text).toBeGreaterThan(0)
      expect(rest, text).not.toMatch(/paypal|google|apple/i)
    }
  })

  it('still counts PayPal when the page presents itself as PayPal', () => {
    for (const [title, body] of [
      ['Log in to your PayPal account', '<p>Pay with PayPal</p>'],
      // The title must not be read as the first item of the list that follows it.
      ['PayPal', '<p>Visa, Mastercard</p>'],
      ['Checkout', '<p>Pay with PayPal</p><h1>Log in to your PayPal account</h1>'],
      ['Verify', '<h1>PayPal</h1> <label>Credit card number</label>'],
      ['Verify', '<p>Your payment with PayPal was suspended</p>'],
      ['Verify', '<p>PayPal, PayPal</p>'],
    ]) {
      const page = factsOf('https://secure-login-portal.com/', title!, `${body}${LOGIN}`)
      expect(page.brandMentions, `${title} ${body}`).toEqual(['paypal'])
      expect(evaluate({ page, network }).level, `${title} ${body}`).toBe('suspicious')
    }
  })

  it('does not let the AI alone flag the logo of an accepted payment method', () => {
    const page = factsOf('https://shop.example.org/checkout', 'Checkout', `<p>Pay with PayPal</p>${LOGIN}`)
    const ai = { url: page.url, brandId: 'paypal', asksForCredentials: true, confidence: 0.9 }
    // Still some evidence: fake checkouts that ask for the PayPal password exist.
    expect(aiBrandImitation({ page: { ...page, hasVisibleCredentialField: true }, network, ai })?.weight).toBe(10)
  })
})
