import type { Rule } from '../shared/types'

/** Phishing domains are usually days old: most are registered for one campaign. */
export const domainAge: Rule = ({ domain }) => {
  const age = domain?.ageDays
  if (age === undefined) return null
  if (age < 7) return { id: 'domain-age', weight: 30, message: `Domain registered ${age} day(s) ago` }
  if (age < 30) return { id: 'domain-age', weight: 15, message: `Domain registered ${age} days ago` }
  return null
}
