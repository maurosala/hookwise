import type { Rule } from '../shared/types'

/** Page scripts contain the address of a chat bot or webhook used to collect stolen data. */
export const exfilInCode: Rule = ({ page }) => {
  if (!page || page.exfilCodeHits.length === 0) return null
  return {
    id: 'exfil-in-code',
    weight: 40,
    message: `Page code sends data to ${page.exfilCodeHits.join(', ')}`,
  }
}

/** The page actually called such an endpoint. */
export const exfilRequest: Rule = ({ network }) => {
  if (network.exfilRequests.length === 0) return null
  const hosts = [...new Set(network.exfilRequests.map((u) => new URL(u).hostname))]
  return {
    id: 'exfil-request',
    weight: 50,
    message: `Page sent a request to ${hosts.join(', ')}`,
  }
}
