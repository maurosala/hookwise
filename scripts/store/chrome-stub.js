// Store screenshot harness: just enough chrome.* and LanguageModel for the settings page.
const stored = {
  settings: {
    sensitivity: 'normal',
    rdapLookups: true,
    dnsLookups: true,
    aiEnabled: true,
    trustedDomains: ['intranet.example.com'],
  },
}
globalThis.chrome = {
  storage: {
    sync: { get: async () => structuredClone(stored), set: async () => {} },
    onChanged: { addListener() {} },
  },
  runtime: { getURL: (p) => p },
}
globalThis.LanguageModel = { availability: async () => 'available' }
