import { describe, expect, it } from 'vitest'
// @ts-expect-error: plain .mjs script, no type declarations
import { publish } from '../scripts/cws-publish.mjs'

type Reply = { status?: number; body: unknown }

/** A fake fetch that answers by "METHOD path-suffix" and records the calls. */
function fakeApi(routes: Record<string, Reply | Reply[]>) {
  const calls: string[] = []
  const fetchFn = async (url: string, init: { method: string }) => {
    const action = url.split(':').pop()
    const key = `${init.method} ${action}`
    calls.push(key)
    const route = routes[key]
    const reply = Array.isArray(route) ? route.shift() : route
    if (!reply) throw new Error(`unexpected ${key}`)
    return { ok: (reply.status ?? 200) < 300, status: reply.status ?? 200, text: async () => JSON.stringify(reply.body) }
  }
  return { fetchFn, calls }
}

const base = { token: 't', publisherId: 'p', extensionId: 'e', zip: new Uint8Array([1]), sleep: async () => {} }

describe('Chrome Web Store publish', () => {
  it('uploads and submits for review', async () => {
    const api = fakeApi({
      'GET fetchStatus': { body: {} },
      'POST upload': { body: { uploadState: 'SUCCEEDED', crxVersion: '0.1.1' } },
      'POST publish': { body: { state: 'PENDING_REVIEW' } },
    })
    await expect(publish({ ...base, fetchFn: api.fetchFn })).resolves.toBe('PENDING_REVIEW')
    expect(api.calls).toEqual(['GET fetchStatus', 'POST upload', 'POST publish'])
  })

  it('waits for an upload still in progress', async () => {
    const api = fakeApi({
      'GET fetchStatus': [{ body: {} }, { body: { lastAsyncUploadState: 'IN_PROGRESS' } }, { body: { lastAsyncUploadState: 'SUCCEEDED' } }],
      'POST upload': { body: { uploadState: 'IN_PROGRESS' } },
      'POST publish': { body: { state: 'PENDING_REVIEW' } },
    })
    await publish({ ...base, fetchFn: api.fetchFn })
    expect(api.calls.filter((c) => c === 'GET fetchStatus')).toHaveLength(3)
  })

  it('refuses to replace a version still in review unless asked', async () => {
    const pending = { body: { submittedItemRevisionStatus: { state: 'PENDING_REVIEW' } } }
    const api = fakeApi({ 'GET fetchStatus': pending })
    await expect(publish({ ...base, fetchFn: api.fetchFn })).rejects.toThrow(/still in review/)
    expect(api.calls).toEqual(['GET fetchStatus'])

    const replace = fakeApi({
      'GET fetchStatus': pending,
      'POST cancelSubmission': { body: {} },
      'POST upload': { body: { uploadState: 'SUCCEEDED' } },
      'POST publish': { body: { state: 'PENDING_REVIEW' } },
    })
    await publish({ ...base, fetchFn: replace.fetchFn, replacePending: true })
    expect(replace.calls).toEqual(['GET fetchStatus', 'POST cancelSubmission', 'POST upload', 'POST publish'])
  })

  it('stops on a failed upload or an API error, without submitting', async () => {
    const failed = fakeApi({ 'GET fetchStatus': { body: {} }, 'POST upload': { body: { uploadState: 'FAILED' } } })
    await expect(publish({ ...base, fetchFn: failed.fetchFn })).rejects.toThrow(/FAILED/)
    expect(failed.calls).not.toContain('POST publish')

    const denied = fakeApi({ 'GET fetchStatus': { status: 403, body: { error: 'forbidden' } } })
    await expect(publish({ ...base, fetchFn: denied.fetchFn })).rejects.toThrow(/403/)
  })
})
