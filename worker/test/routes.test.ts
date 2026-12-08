import { beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/index'
import { png, vp8l } from './fixtures'

const store = new Map<string, { body: ArrayBuffer; httpMetadata?: { contentType?: string } }>()
const BUCKET = {
  put: vi.fn(async (k: string, body: ArrayBuffer, o?: { httpMetadata?: { contentType?: string } }) => {
    store.set(k, { body, httpMetadata: o?.httpMetadata })
  }),
  get: vi.fn(async (k: string) => {
    const v = store.get(k)
    return v ? { body: new Blob([v.body]).stream(), httpMetadata: v.httpMetadata } : null
  }),
  delete: vi.fn(async (k: string | string[]) => {
    for (const x of [k].flat()) store.delete(x)
  }),
}
const env = { BUCKET, SUPABASE_URL: 'http://sb', SUPABASE_ANON_KEY: 'anon', ALLOWED_ORIGIN: 'http://app.test' }
const fetchMock = vi.fn()
const rpcOk = (data: unknown = null) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(data), { status: 200 }))
const rpcErr = (message: string, status = 400) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ code: 'P0001', message }), { status }))
const pad = (u: Uint8Array, n: number) => {
  const o = new Uint8Array(n); o.set(u); return o
}
const up = (body: Uint8Array, type = 'image/webp', token: string | null = 't') =>
  app.request('/upload', { method: 'POST', body, headers: { 'Content-Type': type, ...(token ? { Authorization: `Bearer ${token}` } : {}) } }, env)

beforeEach(() => {
  store.clear(); vi.clearAllMocks(); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock)
})

describe('routes', () => {
  it('upload_ok', async () => {
    rpcOk()
    const r = await up(vp8l(64, 64))
    expect(r.status).toBe(201)
    const { image_key } = await r.json() as { image_key: string }
    expect(image_key).toMatch(/^u_[A-Za-z0-9_-]{22}$/)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://sb/rest/v1/rpc/claim_upload')
    expect(init.headers.Authorization).toBe('Bearer t')
    expect(JSON.parse(init.body)).toEqual({ p_image_key: image_key })
    expect(store.get(image_key)?.httpMetadata?.contentType).toBe('image/webp')
  })
  it('upload_too_big', async () => {
    const r = await up(pad(vp8l(64, 64), 40_001))
    expect(r.status).toBe(400)
    expect(await r.json()).toEqual({ error: 'bad_image' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('upload_png_100k_ok', async () => {
    rpcOk()
    expect((await up(pad(png(64, 64), 100_000), 'image/png')).status).toBe(201)
    expect((await up(pad(png(64, 64), 100_001), 'image/png')).status).toBe(400)
  })
  it('upload_dim_257_rejected', async () => {
    expect((await up(vp8l(257, 10))).status).toBe(400)
    expect((await up(png(10, 257), 'image/png')).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('upload type mismatch rejected', async () => {
    expect((await up(png(8, 8), 'image/webp')).status).toBe(400)
  })
  it('upload_without_token_401', async () => {
    expect((await up(vp8l(8, 8), 'image/webp', null)).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('upload_claim_limit_429', async () => {
    rpcErr('upload_limit')
    expect((await up(vp8l(8, 8))).status).toBe(429)
    expect(store.size).toBe(0)
  })
  it('storage_full 507, rpc not_authenticated 401', async () => {
    rpcErr('storage_full'); expect((await up(vp8l(8, 8))).status).toBe(507)
    rpcErr('not_authenticated'); expect((await up(vp8l(8, 8))).status).toBe(401)
  })
  it('img_headers', async () => {
    store.set('u_' + 'a'.repeat(22), { body: new Uint8Array([1, 2]).buffer, httpMetadata: { contentType: 'image/png' } })
    const r = await app.request('/img/u_' + 'a'.repeat(22), {}, env)
    expect(r.status).toBe(200)
    expect(r.headers.get('Content-Type')).toBe('image/png')
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(r.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
  })
  it('img_bad_key_404', async () => {
    expect((await app.request('/img/..%2Fx', {}, env)).status).toBe(404)
    expect((await app.request('/img/u_short', {}, env)).status).toBe(404)
    expect((await app.request('/img/u_' + 'b'.repeat(22), {}, env)).status).toBe(404)
  })
  it('delete_calls_rpc_then_r2', async () => {
    const key = 'u_' + 'c'.repeat(22)
    store.set(key, { body: new ArrayBuffer(1) })
    rpcOk(key)
    const id = '11111111-1111-1111-1111-111111111111'
    const r = await app.request(`/decorations/${id}/delete`, { method: 'POST', headers: { Authorization: 'Bearer t' } }, env)
    expect(r.status).toBe(204)
    expect(fetchMock.mock.calls[0][0]).toBe('http://sb/rest/v1/rpc/delete_decoration')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ p_decoration_id: id })
    expect(store.has(key)).toBe(false)
  })
  it('delete with null key skips R2; forbidden 403', async () => {
    rpcOk(null)
    expect((await app.request('/admin/decorations/x/remove', { method: 'POST', headers: { Authorization: 'Bearer t' } }, env)).status).toBe(204)
    expect(BUCKET.delete).not.toHaveBeenCalled()
    rpcErr('forbidden')
    const r = await app.request('/decorations/x/delete', { method: 'POST', headers: { Authorization: 'Bearer t' } }, env)
    expect(r.status).toBe(403)
    expect(await r.json()).toEqual({ error: 'forbidden' })
  })
  it('account delete removes keys', async () => {
    const k = 'u_' + 'd'.repeat(22)
    store.set(k, { body: new ArrayBuffer(1) })
    rpcOk([k])
    expect((await app.request('/account/delete', { method: 'POST', headers: { Authorization: 'Bearer t' } }, env)).status).toBe(204)
    expect(store.has(k)).toBe(false)
  })
  it('cors_only_allowed_origin', async () => {
    const ok = await app.request('/img/u_' + 'a'.repeat(22), { headers: { Origin: 'http://app.test' } }, env)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('http://app.test')
    const bad = await app.request('/img/u_' + 'a'.repeat(22), { headers: { Origin: 'http://evil.test' } }, env)
    expect(bad.headers.get('Access-Control-Allow-Origin')).not.toBe('http://evil.test')
    const pre = await app.request('/upload', { method: 'OPTIONS', headers: { Origin: 'http://app.test', 'Access-Control-Request-Method': 'POST' } }, env)
    expect(pre.headers.get('Access-Control-Allow-Methods')).toBe('GET,POST,OPTIONS')
  })
})
