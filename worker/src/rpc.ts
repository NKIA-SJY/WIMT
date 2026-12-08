// Minimal R2 surface (avoids adding @cloudflare/workers-types).
export type R2Like = {
  put(key: string, value: Uint8Array, o?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>
  delete(keys: string | string[]): Promise<void>
}
export type Env = {
  BUCKET: R2Like
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  ALLOWED_ORIGIN: string
}
export type RpcResult = { ok: true; data: unknown } | { ok: false; status: number; code: string }

const STATUS: Record<string, number> = {
  not_authenticated: 401, forbidden: 403, upload_limit: 429, storage_full: 507,
}

export async function callRpc(
  env: Pick<Env, 'SUPABASE_URL' | 'SUPABASE_ANON_KEY'>, token: string, fn: string, args: object,
): Promise<RpcResult> {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await r.text()
  let json: unknown = null
  try { json = text ? JSON.parse(text) : null } catch { /* non-JSON error body */ }
  if (r.ok) return { ok: true, data: json }
  const msg = (json as { message?: unknown } | null)?.message
  // PostgREST: invalid/expired JWT arrives as 401 with a non-code message
  const code = r.status === 401 ? 'not_authenticated' : typeof msg === 'string' && /^[a-z_]+$/.test(msg) ? msg : 'bad_input'
  return { ok: false, status: STATUS[code] ?? 400, code }
}
