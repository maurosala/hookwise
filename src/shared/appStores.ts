/**
 * "Available on Google Play and the App Store": links to the site's own mobile app. Banks,
 * HR portals and shops put them next to the login; naming the store is not presenting
 * yourself as Google or Apple, so these names must not count as brand mentions.
 */
const STORE_NAMES = new RegExp(
  [
    String.raw`\bgoogle\s+play(?:\s+store)?\b`,
    String.raw`\bplay\s+store\b`,
    String.raw`\b(?:apple\s+|mac\s+)?app\s*store\b`,
    String.raw`\bapple\s+store\b`,
    String.raw`\bmicrosoft\s+store\b`,
    String.raw`\b(?:huawei\s+)?app\s*gallery\b`,
  ].join('|'),
  'giu',
)

/** The text with app store names blanked out. */
export function withoutAppStoreNames(text: string): string {
  return text.replace(STORE_NAMES, ' ')
}
