import { expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
vi.mock('./config', () => ({ WORKER_URL: 'https://w.example' }))
const { pickQuality, encodeUnderLimit } = await import('./compose')

it('pickQuality returns the first index under the limit, -1 when none', () => {
  expect(pickQuality([52000, 45000, 39000], 40000)).toBe(2)
  expect(pickQuality([52000, 45000, 41000], 40000)).toBe(-1)
  expect(pickQuality([40000], 40000)).toBe(0)
})

type Cv = { width: number; height: number; toBlob: (cb: (b: Blob | null) => void, type?: string, q?: number) => void }
const blobOf = (n: number, type: string) => new Blob([new Uint8Array(n)], { type })
const fake = (size: number, sizeOf: (type: string, q: number | undefined, w: number) => [number, string]): Cv => ({
  width: size, height: size,
  toBlob(cb, type = 'image/png', q) { const [n, t] = sizeOf(type, q, this.width); cb(blobOf(n, t)) },
})

it('webp: lowers quality until it fits 40,000 B', async () => {
  const cv = fake(256, (_t, q) => [Math.round((q ?? 1) * 50000), 'image/webp'])
  const b = await encodeUnderLimit(cv as unknown as HTMLCanvasElement)
  expect(b.type).toBe('image/webp')
  expect(b.size).toBeLessThanOrEqual(40000)
})
it('png fallback (no webp encoder): accepted up to 100,000 B', async () => {
  const cv = fake(256, () => [90000, 'image/png'])
  const b = await encodeUnderLimit(cv as unknown as HTMLCanvasElement)
  expect(b.type).toBe('image/png')
})
const stubDoc = (sizeOf: (w: number) => number) => vi.stubGlobal('document', {
  createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }),
    toBlob(this: { width: number }, cb: (b: Blob) => void, t: string) { cb(blobOf(sizeOf(this.width), t)) } }),
})
it('too big at 256 retries at 192', async () => {
  stubDoc((w) => (w === 192 ? 30000 : 99999))
  const b = await encodeUnderLimit(fake(256, () => [99999, 'image/webp']) as unknown as HTMLCanvasElement)
  expect(b.size).toBe(30000)
  vi.unstubAllGlobals()
})
it('still too big at 192 is bad_image', async () => {
  stubDoc(() => 99999)
  await expect(encodeUnderLimit(fake(256, () => [99999, 'image/webp']) as unknown as HTMLCanvasElement)).rejects.toMatchObject({ code: 'bad_image' })
  vi.unstubAllGlobals()
})
