export interface Brand {
  id: string
  name: string
  /** Lower-case words that signal the brand in a hostname, title or page text. */
  keywords: string[]
  /** Registrable domains the brand really uses (eTLD+1). */
  officialDomains: string[]
  /** Brand top-level domains the brand owns (ICANN brand TLDs): every host under them is official. */
  officialSuffixes?: string[]
  /** What the logo looks like, for the AI: shape and arrangement first, colors last. */
  logo: string
}

// Starter list. Grow it from real phishing reports; keep keywords specific
// enough to avoid matching unrelated words.
export const BRANDS: Brand[] = [
  {
    id: 'google',
    name: 'Google',
    keywords: ['google', 'gmail'],
    officialDomains: [
      'google.com', 'google.it', 'gmail.com', 'googleusercontent.com',
      'gstatic.com', 'googleapis.com', 'youtube.com', 'withgoogle.com',
    ],
    officialSuffixes: ['google', 'gmail', 'youtube', 'android', 'chrome', 'goog'],
    logo: 'a single bold letter "G" ring in blue, red, yellow and green, or the word "Google" with each letter colored',
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    keywords: ['microsoft', 'office365', 'outlook', 'onedrive', 'sharepoint'],
    officialDomains: [
      'microsoft.com', 'microsoftonline.com', 'live.com', 'office.com',
      'outlook.com', 'sharepoint.com', 'onedrive.com', 'azure.com',
    ],
    // e.g. teams.public.onecdn.static.microsoft: Defender Safe Links, which links opened from Teams go through.
    officialSuffixes: ['microsoft', 'azure', 'bing', 'office', 'skype', 'windows', 'xbox'],
    logo: 'a 2x2 grid of squares (orange-red, green, blue, yellow), often next to the word "Microsoft"',
  },
  {
    id: 'okta',
    name: 'Okta',
    keywords: ['okta'],
    officialDomains: ['okta.com', 'oktacdn.com', 'okta-emea.com', 'oktapreview.com'],
    logo: 'the lowercase word "okta" in dark blue, the "o" drawn as a ring',
  },
  {
    id: 'apple',
    name: 'Apple',
    keywords: ['apple', 'icloud'],
    officialDomains: ['apple.com', 'icloud.com'],
    officialSuffixes: ['apple'],
    logo: 'an apple silhouette with a bite taken out of its right side and a leaf on top, usually black or grey',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    keywords: ['paypal'],
    officialDomains: ['paypal.com', 'paypal.it'],
    logo: 'two overlapping italic letters "P" in dark and light blue, or the word "PayPal" in blue',
  },
]

export const brandById = (id: string): Brand | undefined => BRANDS.find((b) => b.id === id)
