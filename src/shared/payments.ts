import { BRANDS } from './brands'

/**
 * "Pay with PayPal", "Visa, Mastercard, PayPal": how a shop lets you pay. Accepting a payment
 * method is not presenting yourself as that company, so these mentions must not count.
 *
 * Only the phrase or the list is removed: "PayPal" in the title, in a heading or in "Log in to
 * your PayPal account" keeps counting. Patterns use plain spaces, because the text comes with
 * whitespace normalized and a line break only between title and body, which must not be crossed.
 */
const WALLET = String.raw`(?:paypal|(?:apple|google)(?: +(?:pay|wallet))?)`
const ARTICLE = String.raw`(?:(?:your|il tuo|tu|votre|ihrem) +)?`
const GAP = String.raw`(?:[^\s.!?:]+ +){0,4}`

// Verbs, and "payments" in the plural only: "your payment with PayPal was suspended" is
// how phishing talks, not a shop.
const PHRASE_PATTERNS: RegExp[] = [
  String.raw`\b(?:pay|check ?out|buy|order|donate|payments) +${GAP}(?:with|using|via|by|through) +${ARTICLE}${WALLET}\b`,
  String.raw`\b(?:paga|pagare|acquista|dona|pagamenti) +${GAP}(?:con|tramite|via) +${ARTICLE}${WALLET}\b`,
  String.raw`\b(?:paga|pagar|compra|comprar|pagos) +${GAP}(?:con|mediante) +${ARTICLE}${WALLET}\b`,
  String.raw`\b(?:payer|payez|acheter|paiements) +${GAP}(?:avec|par|via) +${ARTICLE}${WALLET}\b`,
  String.raw`\bmit +${ARTICLE}${WALLET} +(?:be)?zahlen\b`,
  String.raw`\b(?:we accept|accettiamo|aceptamos|nous acceptons|wir akzeptieren) +${WALLET}\b`,
].map((p) => new RegExp(p, 'giu'))

const METHOD = `(?:${[
  'paypal',
  '(?:apple|google) +pay',
  'visa',
  'master ?card',
  'maestro',
  'american express',
  'amex',
  'klarna',
  'satispay',
  'scalapay',
  'postepay',
  'bancontact',
  '(?:credit|debit) cards?',
  'bank transfer',
  'cart[ae] di (?:credito|debito)',
  'bonifico(?: bancario)?',
  'tarjetas? de (?:crédito|débito)',
  'cartes? bancaires?',
  'kreditkarten?',
].join('|')})`
const EXPLICIT_SEPARATOR = String.raw`(?: *[,/|·•+&] *(?:(?:and|or) +)?| +(?:and|or|e|o|y|et|ou|und|oder) +)`
const METHOD_LIST = new RegExp(String.raw`\b${METHOD}\b(?:(?:${EXPLICIT_SEPARATOR}| +)${METHOD}\b)+`, 'giu')
const HAS_SEPARATOR = new RegExp(EXPLICIT_SEPARATOR, 'iu')

/** Methods that make a list when only spaces separate them; two could be a heading and a label. */
const MIN_UNSEPARATED_METHODS = 3

function isMethodList(match: string): boolean {
  const methods = new Set(match.toLowerCase().match(new RegExp(METHOD, 'giu')))
  return methods.size >= MIN_UNSEPARATED_METHODS || (methods.size > 1 && HAS_SEPARATOR.test(match))
}

/** Removes payment phrases and lists of payment methods; returns the brands they named. */
export function splitPaymentMentions(text: string): { text: string; paymentBrands: string[] } {
  const found = new Set<string>()
  const remove = (match: string): string => {
    const lower = match.toLowerCase()
    for (const brand of BRANDS) if (brand.keywords.some((k) => lower.includes(k))) found.add(brand.id)
    return ' '
  }
  let rest = text.replace(METHOD_LIST, (match) => (isMethodList(match) ? remove(match) : match))
  for (const pattern of PHRASE_PATTERNS) rest = rest.replace(pattern, remove)
  return { text: rest, paymentBrands: [...found] }
}
