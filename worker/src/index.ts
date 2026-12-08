import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { imageInfo } from './image-info'
import { callRpc, type Env, type RpcResult } from './rpc'

const MAX_BYTES = { 'image/webp': 40_000, 'image/png': 100_000 } as const
const MAX_DIM = 256
const KEY_RE = /^u_[A-Za-z0-9_-]{22}$/

const app = new Hono<{ Bindings: Env }>()

app.use('*', (c, next) =>
  cors({ origin: c.env.ALLOWED_ORIGIN, allowMethods: ['GET', 'POST', 'OPTIONS'], allowHeaders: ['Authorization', 'Content-Type'] })(c, next))

const bearer = (h: string | undefined) => h?.match(/^Bearer (.+)$/)?.[1]

function newKey() {
  const s = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
  return 'u_' + s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

app.post('/upload', async (c) => {
  const token = bearer(c.req.header('Authorization'))
  if (!token) return c.json({ error: 'not_authenticated' }, 401)
  const type = c.req.header('Content-Type')?.split(';')[0].trim()
  const max = type === 'image/webp' || type === 'image/png' ? MAX_BYTES[type] : 0
  const bad = () => c.json({ error: 'bad_image' }, 400)
  if (!max || Number(c.req.header('Content-Length') ?? 0) > max) return bad()
  const bytes = new Uint8Array(await c.req.arrayBuffer())
  if (bytes.length > max) return bad()
  const info = imageInfo(bytes)
  if (!info || `image/${info.type}` !== type || info.width > MAX_DIM || info.height > MAX_DIM) return bad()

  const key = newKey()
  const r = await callRpc(c.env, token, 'claim_upload', { p_image_key: key })
  if (!r.ok) return c.json({ error: r.code }, r.status as 401)
  try {
    await c.env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } })
  } catch {
    return c.json({ error: 'storage_error' }, 500) // claimed key stays unused
  }
  return c.json({ image_key: key }, 201)
})

app.get('/img/:key', async (c) => {
  const key = c.req.param('key')
  if (!KEY_RE.test(key)) return c.notFound()
  const o = await c.env.BUCKET.get(key)
  if (!o) return c.notFound()
  return new Response(o.body, {
    headers: {
      'Content-Type': o.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})

// RPC, then delete returned R2 key(s). A failed R2 delete leaves an orphan object, not a user-visible error.
function deleteRoute(path: string, fn: string, argName: string | null) {
  app.post(path, async (c) => {
    const token = bearer(c.req.header('Authorization'))
    if (!token) return c.json({ error: 'not_authenticated' }, 401)
    const r: RpcResult = await callRpc(c.env, token, fn, argName ? { [argName]: c.req.param('id') } : {})
    if (!r.ok) return c.json({ error: r.code }, r.status as 400)
    const keys = ([] as unknown[]).concat(r.data ?? []).filter((k): k is string => typeof k === 'string' && KEY_RE.test(k))
    if (keys.length) await c.env.BUCKET.delete(keys).catch(() => {})
    return c.body(null, 204)
  })
}
deleteRoute('/decorations/:id/delete', 'delete_decoration', 'p_decoration_id')
deleteRoute('/admin/decorations/:id/remove', 'admin_remove_decoration', 'p_decoration_id')
deleteRoute('/account/delete', 'delete_my_account', null)

export default app
