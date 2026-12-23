/**
 * "This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service
 * apply.": Google asks every site that hides the reCAPTCHA badge to show this notice. It says
 * who runs the captcha, not who runs the page, so it must not count as a brand mention.
 *
 * The patterns need "reCAPTCHA", "Google" and the privacy policy close together, so that a
 * brand merely following the word ("reCAPTCHA Sign in to Google") still counts.
 */
const PRIVACY = String.raw`(?:privacy|privacidad|confidentialité|datenschutz\p{L}*|prywatności)`

const NOTICE_PATTERNS: RegExp[] = [
  // English: reCAPTCHA and the Google Privacy Policy
  String.raw`\brecaptcha[.,]?\s+(?:and\s+)?(?:the\s+)?google(?:['’]s)?\s+privacy(?!\p{L})`,
  // Italian, Spanish, French, German, Polish: reCAPTCHA … privacy policy and terms … Google
  String.raw`\brecaptcha\s+(?:[^\s.]+\s+){0,6}${PRIVACY}\s+(?:[^\s.]+\s+){0,8}google\b`,
].map((p) => new RegExp(p, 'giu'))

/** Removes the reCAPTCHA legal notice from the page text. */
export function stripRecaptchaNotice(text: string): string {
  return NOTICE_PATTERNS.reduce((rest, pattern) => rest.replace(pattern, ' '), text)
}
