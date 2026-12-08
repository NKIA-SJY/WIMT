const KEY = 'next'

/** Internal paths only: a single leading `/`, not `//` or `/\`. */
export const safeNext = (p: unknown): string | null =>
  typeof p === 'string' && /^\/(?![/\\])/.test(p) ? p : null

/** Guard target: keeps the return path in the URL so it survives a webview switch. */
export const loginRedirect = (path: string) => `/?next=${encodeURIComponent(safeNext(path) ?? '/me')}`

export const rememberNext = (path: string) => {
  const p = safeNext(path)
  if (p) sessionStorage.setItem(KEY, p)
}

/** Explicit `?next=` value wins over the remembered one; falls back to /me. */
export function consumeNext(fromUrl?: string | null): string {
  const stored = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  return safeNext(fromUrl) ?? safeNext(stored) ?? '/me'
}

/** Set by account deletion: the next sign-out is deliberate, so RequireAuth must not remember the page. */
export const leaving = { on: false }
