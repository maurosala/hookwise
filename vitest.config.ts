import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts so the CRXJS plugin does not run during tests.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
  },
})
