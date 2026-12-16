import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import manifest from './src/manifest.config.ts'

export default defineConfig({
  plugins: [crx({ manifest })],
  build: {
    rollupOptions: {
      // Extension pages not referenced by the manifest (opened from code) must be listed here.
      input: { welcome: 'src/welcome/index.html', offscreen: 'src/offscreen/index.html' },
    },
  },
})
