// Renders the Chrome Web Store images into docs/store/images/:
//   screenshot-1-block.png, screenshot-2-banner.png, screenshot-3-settings.png (1280×800)
//   promo-small.png (440×280), store-icon.png (128×128, artwork 96×96)
//   readme-banner.png (the promo tile at 2x with rounded corners, for README.md)
// Screenshots show the real UI (warning component and settings page, served by Vite with a
// small chrome.* stub) in headless Chrome. Run: npm run store-assets. The PNGs are committed.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { Resvg } from '@resvg/resvg-js'
import { createServer } from 'vite'

const root = new URL('..', import.meta.url).pathname
const outDir = `${root}docs/store/images/`
mkdirSync(outDir, { recursive: true })

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** Test page HTML with its asset paths rebased under the Vite root, plus the warning harness. */
function testPage(dir) {
  return readFileSync(`${root}test-pages/${dir}/index.html`, 'utf8')
    .replace(/<script[^>]*src="\/app\.js"[^>]*><\/script>/, '')
    .replace(/(href|src)="\/(?!\/)/g, `$1="/test-pages/${dir}/`)
    // The "test page" strip is for developers; in a store picture it only clutters the warning.
    .replace('</head>', '<style>.test-banner{display:none}body{padding-top:110px}</style></head>')
    .replace('</body>', '<script type="module" src="/scripts/store/warning-shot.ts"></script></body>')
}

const pages = {
  '/shot/block': () => testPage('kit'),
  '/shot/banner': () => testPage('logo-kit'),
  '/shot/settings': () =>
    readFileSync(`${root}src/options/index.html`, 'utf8')
      .replace(/(href|src)="\.\//g, '$1="/src/options/')
      .replace('<head>', '<head><script src="/scripts/store/chrome-stub.js"></script>'),
}

const server = await createServer({
  configFile: false,
  root,
  publicDir: 'public',
  logLevel: 'error',
  // No HMR: nothing to reload, and no websocket left open while Chrome takes the picture.
  server: { port: 5199, strictPort: true, host: '127.0.0.1', hmr: false, ws: false },
  plugins: [
    {
      name: 'store-shots',
      configureServer(s) {
        s.middlewares.use(async (req, res, next) => {
          const path = req.url?.split('?')[0] ?? ''
          const page = pages[path]
          if (!page) return next()
          res.setHeader('content-type', 'text/html')
          res.end(await s.transformIndexHtml(req.url, page()))
        })
      },
    },
  ],
})
await server.listen()

const shots = [
  ['screenshot-1-block.png', '/shot/block?view=block'],
  ['screenshot-2-banner.png', '/shot/banner?view=banner'],
  ['screenshot-3-settings.png', '/shot/settings'],
]
// A throwaway profile: without it Chrome hands the job to an already open Chrome and hangs.
const profile = mkdtempSync(`${tmpdir()}/hookwise-shots-`)
try {
  for (const [file, path] of shots) {
    // Async on purpose: a sync spawn would block this process, and with it the Vite server
    // Chrome is loading the page from.
    await promisify(execFile)(CHROME, [
      '--headless=new',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1280,800',
      // No entrance animation: capture the warning fully drawn.
      '--force-prefers-reduced-motion',
      `--screenshot=${outDir}${file}`,
      `http://127.0.0.1:5199${path}`,
    ], { timeout: 60_000 })
    console.log(`docs/store/images/${file}`)
  }
} finally {
  await server.close()
  rmSync(profile, { recursive: true, force: true })
}

const icon = readFileSync(`${root}assets/icon.svg`, 'utf8')
const iconInner = icon.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
const viewBox = icon.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 128 128'

// Store icon: Google asks for 128×128 with the artwork in the central 96×96 and 16 px of
// transparent margin, unlike the toolbar icons, which fill the whole square.
writeFileSync(
  `${outDir}store-icon.png`,
  new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
      <svg x="16" y="16" width="96" height="96" viewBox="${viewBox}">${iconInner}</svg>
    </svg>`,
  ).render().asPng(),
)
console.log('docs/store/images/store-icon.png')

// Small promo tile: the icon and the name on the icon's own gradient (indigo to sky).
const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280" viewBox="0 0 440 280">
  <defs>
    <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#0ea5e9"/>
    </linearGradient>
  </defs>
  <rect width="440" height="280" fill="url(#tile)"/>
  <svg x="40" y="84" width="112" height="112" viewBox="${viewBox}">${iconInner}</svg>
  <text x="176" y="132" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="44" font-weight="700" fill="#f8fafc">Hookwise</text>
  <text x="178" y="166" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="18" fill="#e0f2fe">Spots fake sign-in pages</text>
  <text x="178" y="190" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="18" fill="#e0f2fe">before you type a password</text>
</svg>`
writeFileSync(
  `${outDir}promo-small.png`,
  new Resvg(tile, { font: { loadSystemFonts: true } }).render().asPng(),
)
console.log('docs/store/images/promo-small.png')

// README banner: the same tile at 2x (sharp on high-density screens, shown at 440 px wide),
// with rounded corners so it sits well on GitHub's light and dark themes.
const banner = tile.replace('<rect width="440" height="280"', '<rect width="440" height="280" rx="20"')
writeFileSync(
  `${outDir}readme-banner.png`,
  new Resvg(banner, { font: { loadSystemFonts: true }, fitTo: { mode: 'width', value: 880 } }).render().asPng(),
)
console.log('docs/store/images/readme-banner.png')
