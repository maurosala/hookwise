import { defineManifest } from '@crxjs/vite-plugin'
import pkg from '../package.json' with { type: 'json' }

export default defineManifest({
  manifest_version: 3,
  name: 'Hookwise',
  version: pkg.version,
  description: pkg.description,
  action: {
    default_title: 'Hookwise',
    default_popup: 'src/popup/index.html',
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
  permissions: ['storage', 'webRequest'],
  // Needed by webRequest and by the RDAP lookups made from the service worker.
  host_permissions: ['http://*/*', 'https://*/*'],
})
