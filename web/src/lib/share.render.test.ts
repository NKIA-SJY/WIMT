// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { imageUrl } from './images'
import { renderStory } from './share'

vi.mock('./supabase', () => ({ supabase: {} }))

const UKEY = 'u_' + 'x'.repeat(22)
const tree = {
  share_key: 'k', shape: 'classic', color: 'red', owner_name: '민수', count: 2, shape_locked: false,
  letters_open_at: '', write_close_at: '', server_now: '',
  decorations: [
    { id: 'a', image_key: 'preset-02', x: 0.4, y: 0.5, kind: 'preset' },
    { id: 'b', image_key: UKEY, x: 0.6, y: 0.5, kind: 'frame' },
  ],
} as never

let failing: (src: string) => boolean
let blobOut: Blob | null
let drawn: string[]
const loaded: string[] = []

beforeEach(() => {
  failing = () => false; blobOut = new Blob(['p']); drawn = []; loaded.length = 0
  vi.stubGlobal('Image', class {
    onload: () => void = () => {}; onerror: () => void = () => {}; crossOrigin = ''; width = 10; height = 10
    set src(v: string) { loaded.push(v); queueMicrotask(() => (failing(v) ? this.onerror() : this.onload())) }
  })
  const ctx = {
    drawImage: () => drawn.push('x'),
    fillRect() {}, fillText() {}, measureText: () => ({ width: 100 }),
    createLinearGradient: () => ({ addColorStop() {} }),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb) { cb(blobOut) })
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: vi.fn().mockResolvedValue([]) } })
})
afterEach(() => vi.unstubAllGlobals())

it('happy path resolves a PNG blob and requests each ornament with crossOrigin', async () => {
  const spy = vi.fn()
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue({
    drawImage: spy, fillRect() {}, fillText() {}, measureText: () => ({ width: 100 }), createLinearGradient: () => ({ addColorStop() {} }),
  } as never)
  await expect(renderStory(tree)).resolves.toBeInstanceOf(Blob)
  // bg, mask (offscreen), offscreen onto main, ink, 2 ornaments: each exactly once
  expect(spy.mock.calls.length).toBe(6)
  expect(loaded).toContain('/ornaments/preset-02.webp')
  expect(loaded).toContain(imageUrl(UKEY))
})

it('a failing ornament falls back to preset-01 and the render still resolves', async () => {
  failing = (s) => s === imageUrl(UKEY)
  await expect(renderStory(tree)).resolves.toBeInstanceOf(Blob)
  expect(loaded).toContain('/ornaments/preset-01.webp')
})

it('rejecting document.fonts.load still resolves', async () => {
  ;(document.fonts.load as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('font blocked'))
  await expect(renderStory(tree)).resolves.toBeInstanceOf(Blob)
})

it.each(['mask', 'ink'])('missing tree %s rejects ApiError unknown', async (part) => {
  failing = (s) => s.includes(`-${part}.webp`)
  await expect(renderStory(tree)).rejects.toMatchObject({ code: 'unknown' })
  await expect(renderStory(tree)).rejects.toBeInstanceOf(ApiError)
})

it('toBlob null rejects ApiError unknown', async () => {
  blobOut = null
  await expect(renderStory(tree)).rejects.toMatchObject({ code: 'unknown' })
})
