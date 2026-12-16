import { defineManifest } from '@crxjs/vite-plugin'
import pkg from '../package.json' with { type: 'json' }

const ICONS = {
  16: 'icons/icon-16.png',
  32: 'icons/icon-32.png',
  48: 'icons/icon-48.png',
  128: 'icons/icon-128.png',
}

export default defineManifest({
  manifest_version: 3,
  name: 'Hookwise',
  version: pkg.version,
  // Web Store summary and chrome://extensions description, translated in public/_locales
  // (at most 132 characters each; en matches package.json).
  description: '__MSG_extDescription__',
  default_locale: 'en',
  homepage_url: pkg.homepage,
  // Files in public/ are copied to the root of dist/.
  icons: ICONS,
  action: {
    default_title: 'Hookwise',
    default_popup: 'src/popup/index.html',
    default_icon: ICONS,
  },
  options_ui: {
    page: 'src/options/index.html',
    open_in_tab: true,
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  content_scripts: [
    {
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/index.ts'],
      run_at: 'document_idle',
    },
  ],
  // storage: per-tab state and lookup cache. webRequest: observe (not block) exfiltration calls.
  // scripting: inject the content script into tabs opened before install/update.
  // offscreen: hidden page that runs Gemini Nano (the Prompt API is not available in workers).
  permissions: ['storage', 'webRequest', 'scripting', 'offscreen'],
  // Needed by webRequest, by RDAP/DoH lookups from the service worker, and by
  // captureVisibleTab (screenshot for the AI), which requires <all_urls>.
  host_permissions: ['<all_urls>'],
})
