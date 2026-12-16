// Local pages for trying Hookwise in Chrome. No dependencies.
//
//   http://googletest.localhost:5180/  -> kit/    (imitates the googlecloudinvitation.com kit)
//   http://shop.localhost:5180/        -> benign/ (ordinary login, must stay safe)
//   http://portal.localhost:5180/      -> logo-kit/ (brand only in the logo: for the AI)
//
// Chrome resolves every *.localhost name to 127.0.0.1, so no /etc/hosts changes are needed.
// The host decides the page because the hostname itself is one of the signals.

import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.env.PORT ?? 5180)
const ROOT = fileURLToPath(new URL('.', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }

createServer(async (req, res) => {
  const host = (req.headers.host ?? '').split(':')[0]
  const site = host.startsWith('googletest.') ? 'kit' : host.startsWith('portal.') ? 'logo-kit' : 'benign'
  const path = new URL(req.url ?? '/', 'http://x').pathname
  const file = normalize(join(ROOT, site, path === '/' ? 'index.html' : path))

  if (!file.startsWith(join(ROOT, site))) {
    res.writeHead(403).end()
    return
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`kit:    http://googletest.localhost:${PORT}/   expected: phishing (80, then 130 after the captcha)`)
  console.log(`benign: http://shop.localhost:${PORT}/         expected: safe (0)`)
  console.log(`logo:   http://portal.localhost:${PORT}/       expected: 0 without AI, ai-brand-imitation +30 with AI`)
})
