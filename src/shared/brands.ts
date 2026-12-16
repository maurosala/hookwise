export interface Brand {
  id: string
  name: string
  /** Lower-case words that signal the brand in a hostname, title or page text. */
  keywords: string[]
  /** Registrable domains the brand really uses (eTLD+1). */
  officialDomains: string[]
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
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    keywords: ['microsoft', 'office365', 'outlook', 'onedrive', 'sharepoint'],
    officialDomains: [
      'microsoft.com', 'microsoftonline.com', 'live.com', 'office.com',
      'outlook.com', 'sharepoint.com', 'onedrive.com', 'azure.com',
    ],
  },
  {
    id: 'okta',
    name: 'Okta',
    keywords: ['okta'],
    officialDomains: ['okta.com', 'oktacdn.com', 'okta-emea.com', 'oktapreview.com'],
  },
  {
    id: 'apple',
    name: 'Apple',
    keywords: ['apple', 'icloud'],
    officialDomains: ['apple.com', 'icloud.com'],
  },
  {
    id: 'paypal',
    name: 'PayPal',
    keywords: ['paypal'],
    officialDomains: ['paypal.com', 'paypal.it'],
  },
]

export const brandById = (id: string): Brand | undefined => BRANDS.find((b) => b.id === id)
