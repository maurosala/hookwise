// Zips dist/ into release/hookwise-<version>.zip, the file to upload to the Chrome Web Store.
// Run through `npm run package`, which builds first.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

const root = new URL('..', import.meta.url).pathname
const { version } = JSON.parse(readFileSync(`${root}package.json`, 'utf8'))
const manifest = JSON.parse(readFileSync(`${root}dist/manifest.json`, 'utf8'))

if (manifest.version !== version) {
  throw new Error(`dist/manifest.json is ${manifest.version}, package.json is ${version}: rebuild`)
}
// A dist built by `npm run dev` loads code from the Vite dev server: never ship it.
if (existsSync(`${root}dist/vendor/vite-client.js`) || JSON.stringify(manifest).includes('localhost')) {
  throw new Error('dist/ is a dev build: stop `npm run dev` and run `npm run package` again')
}

const out = `${root}release/hookwise-${version}.zip`
mkdirSync(`${root}release`, { recursive: true })
rmSync(out, { force: true })
// -X: no extra file attributes; exclude macOS metadata.
execFileSync('zip', ['-r', '-X', '-q', out, '.', '-x', '*.DS_Store'], { cwd: `${root}dist`, stdio: 'inherit' })
console.log(`release/hookwise-${version}.zip`)
