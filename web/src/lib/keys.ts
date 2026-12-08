const KEY = /^[A-Za-z0-9_-]{22}$/

export const isValidShareKey = (s: string) => KEY.test(s)

/** Accepts a full `.../t/<key>` URL or a bare key. */
export function extractShareKey(input: string): string | null {
  const s = input.trim()
  const key = s.match(/\/t\/([^/?#\s]+)/)?.[1] ?? s
  return isValidShareKey(key) ? key : null
}
