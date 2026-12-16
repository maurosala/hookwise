// Uploads release/hookwise-<version>.zip to the Chrome Web Store and submits it for review,
// through the Chrome Web Store API v2. Run by .github/workflows/release.yml on a version tag.
//
// Environment:
//   CWS_ACCESS_TOKEN     OAuth access token with scope https://www.googleapis.com/auth/chromewebstore
//   CWS_PUBLISHER_ID     Developer Dashboard > Account / Publisher settings
//   CWS_EXTENSION_ID     the item's 32-character ID
//   CWS_REPLACE_PENDING  "true" to cancel a submission still in review and send this one instead

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const API = 'https://chromewebstore.googleapis.com'
const POLL_MS = 5_000
const POLL_TIMES = 24

/** Calls the API and returns the JSON body; any non-2xx status becomes an error with the body. */
export async function call(fetchFn, token, method, url, body, headers = {}) {
  const res = await fetchFn(url, { method, body, headers: { authorization: `Bearer ${token}`, ...headers } })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status}: ${text}`)
  return text ? JSON.parse(text) : {}
}

/**
 * The whole release: refuse to clobber a pending review unless asked, upload, wait for the
 * upload to finish, submit. Returns the submission state (PENDING_REVIEW, PUBLISHED…).
 */
export async function publish({ fetchFn = fetch, token, publisherId, extensionId, zip, replacePending = false, sleep }) {
  const item = `${API}/v2/publishers/${publisherId}/items/${extensionId}`
  const wait = sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)))

  const status = await call(fetchFn, token, 'GET', `${item}:fetchStatus`)
  if (status.submittedItemRevisionStatus?.state === 'PENDING_REVIEW') {
    if (!replacePending) {
      throw new Error(
        'A previous version is still in review. Wait for the outcome, or set the repository ' +
          'variable CWS_REPLACE_PENDING=true to cancel that submission and send this one.',
      )
    }
    console.log('Cancelling the submission still in review')
    await call(fetchFn, token, 'POST', `${item}:cancelSubmission`)
  }

  const upload = await call(
    fetchFn,
    token,
    'POST',
    `${API}/upload/v2/publishers/${publisherId}/items/${extensionId}:upload`,
    zip,
    { 'content-type': 'application/zip' },
  )
  let state = upload.uploadState
  for (let i = 0; state === 'IN_PROGRESS' && i < POLL_TIMES; i++) {
    await wait(POLL_MS)
    state = (await call(fetchFn, token, 'GET', `${item}:fetchStatus`)).lastAsyncUploadState
  }
  if (state !== 'SUCCEEDED') throw new Error(`Upload did not succeed: ${state ?? 'no state'} ${JSON.stringify(upload)}`)
  console.log(`Uploaded version ${upload.crxVersion ?? '(processing)'}`)

  // DEFAULT_PUBLISH: goes live as soon as the review approves it.
  const result = await call(fetchFn, token, 'POST', `${item}:publish`, JSON.stringify({ publishType: 'DEFAULT_PUBLISH' }), {
    'content-type': 'application/json',
  })
  for (const w of result.warningInfo?.warnings ?? []) console.warn(`Warning: ${w.reason}: ${w.description}`)
  console.log(`Submitted: ${result.state}`)
  return result.state
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = (name) => {
    const v = process.env[name]
    if (!v) throw new Error(`Missing environment variable ${name}`)
    return v
  }
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  await publish({
    token: env('CWS_ACCESS_TOKEN'),
    publisherId: env('CWS_PUBLISHER_ID'),
    extensionId: env('CWS_EXTENSION_ID'),
    zip: readFileSync(new URL(`../release/hookwise-${version}.zip`, import.meta.url)),
    replacePending: process.env.CWS_REPLACE_PENDING === 'true',
  })
}
