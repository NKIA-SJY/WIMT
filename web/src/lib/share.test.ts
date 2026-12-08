// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fitName, ornamentSize, shareOrSave } from './share'

const blob = new Blob(['x'], { type: 'image/png' })
let clicked: HTMLAnchorElement | null
const nav = (o: Record<string, unknown>) => vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome', ...o })

beforeEach(() => {
  clicked = null
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked = this })
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.unstubAllGlobals())

it('canShare true -> share with the file, "shared"', async () => {
  const share = vi.fn().mockResolvedValue(undefined)
  nav({ canShare: () => true, share })
  expect(await shareOrSave(blob)).toBe('shared')
  expect(share.mock.calls[0][0].files[0]).toBeInstanceOf(File)
  expect(clicked).toBeNull()
})
it('canShare false -> download link, "downloaded", URL revoked', async () => {
  vi.useFakeTimers()
  nav({ canShare: () => false })
  expect(await shareOrSave(blob)).toBe('downloaded')
  expect(clicked!.download).toBe('my-tree-story.png')
  vi.advanceTimersByTime(1000); vi.useRealTimers()
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
})
it('no navigator.canShare -> download', async () => {
  nav({})
  expect(await shareOrSave(blob)).toBe('downloaded')
})
it('Instagram in-app UA -> "manual" before touching share', async () => {
  const share = vi.fn()
  nav({ userAgent: 'Mozilla/5.0 Instagram 300.0', canShare: () => true, share })
  expect(await shareOrSave(blob)).toBe('manual')
  expect(share).not.toHaveBeenCalled()
})
it('AbortError -> "cancelled" without throwing or downloading', async () => {
  nav({ canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')) })
  expect(await shareOrSave(blob)).toBe('cancelled')
  expect(clicked).toBeNull()
})
it('other share error falls through to download', async () => {
  nav({ canShare: () => true, share: vi.fn().mockRejectedValue(new Error('boom')) })
  expect(await shareOrSave(blob)).toBe('downloaded')
})

const mono = (size: number, t: string) => [...t].length * size * 0.5
it('fitName keeps the line within the width, ellipsizing code points', () => {
  const ok = fitName('민수', ' 님의 트리', 900, mono, 72, 44)
  expect(ok).toEqual({ text: '민수 님의 트리', size: 72 })
  const long = fitName('🎄'.repeat(40), '님의 트리 · 장식 100개', 900, mono, 72, 44)
  expect(long.size).toBe(44)
  expect(mono(long.size, long.text)).toBeLessThanOrEqual(900)
  expect(long.text).toContain('…')
  expect([...long.text].includes('\uD83C')).toBe(false) // never splits a surrogate pair
})
it('ornamentSize shrinks with count but stays legible', () => {
  expect(ornamentSize(800, 1)).toBeCloseTo(800 * 0.16)
  expect(ornamentSize(800, 100)).toBeCloseTo(800 * 0.07)
  expect(ornamentSize(800, 30)).toBeLessThan(ornamentSize(800, 10))
})
