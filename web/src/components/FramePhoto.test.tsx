// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Fit } from '../lib/photoFit'

vi.mock('../lib/api', () => ({ ApiError: class extends Error { code: string; constructor(c: string) { super(c); this.code = c } } }))
vi.mock('../lib/photo', () => ({ loadPhoto: vi.fn() }))
const encodeUnderLimit = vi.fn()
vi.mock('../lib/compose', () => ({
  drawFrame: vi.fn(), composeFrame: vi.fn(() => ({ fake: 'canvas' })), encodeUnderLimit: (c: unknown) => encodeUnderLimit(c),
}))
vi.mock('../lib/frames', async (orig) => ({ ...(await orig<object>()) }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const { default: FramePhoto } = await import('./FramePhoto')

const photo = { width: 4000, height: 3000, close: vi.fn() } as unknown as ImageBitmap
const onReady = vi.fn(), onNext = vi.fn()
let root: Root, host: HTMLElement, shown: () => Fit

function Harness({ ready = false }: { ready?: boolean }) {
  const [fit, setFit] = useState<Fit>({ z: 1, ox: 0, oy: 0 })
  shown = () => fit
  return <FramePhoto frame="circle" onFrame={() => {}} photo={photo} onPhoto={() => {}} fit={fit} onFit={setFit}
    ready={ready} onReady={onReady} onNext={onNext} onBack={() => {}} />
}
const stage = () => host.querySelector('canvas.frame__stage') as HTMLCanvasElement
const nextBtn = () => [...host.querySelectorAll('button')].find((b) => /^(다음|만드는 중…)$/.test(b.textContent!)) as HTMLButtonElement
const key = (k: string) => act(() => { stage().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })) })
const ptr = (type: string, id: number, x: number, y: number) =>
  act(() => { const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); Object.defineProperty(e, 'pointerId', { value: id }); stage().dispatchEvent(e) })
async function mount(ready = false) {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<Harness ready={ready} />) })
}

beforeEach(() => {
  encodeUnderLimit.mockReset(); onReady.mockReset(); onNext.mockReset()
  vi.stubGlobal('Path2D', class {})
  HTMLCanvasElement.prototype.getContext = (() => ({})) as never
  HTMLElement.prototype.setPointerCapture = vi.fn()
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('keyboard: + and - zoom within 1..3, arrows pan and stay clamped so the photo covers the frame', async () => {
  await mount()
  key('+'); expect(shown().z).toBe(1.25)
  key('-'); key('-'); expect(shown().z).toBe(1)
  for (let i = 0; i < 20; i++) key('ArrowRight')
  expect(shown().ox).toBeCloseTo(1 / 6) // 4000x3000 at zoom 1: the max overhang is (4/3 - 1) / 2
  expect(shown().oy).toBe(0)
  for (let i = 0; i < 20; i++) key('+')
  expect(shown().z).toBe(3)
})

it('다음 encodes the composed canvas once, reports the blob, then moves on; the button is busy meanwhile', async () => {
  let done!: (b: Blob) => void
  encodeUnderLimit.mockReturnValue(new Promise<Blob>((r) => { done = r }))
  await mount()
  await act(async () => { nextBtn().click(); nextBtn().click() })
  expect(nextBtn().disabled).toBe(true); expect(nextBtn().textContent).toBe('만드는 중…')
  const blob = new Blob(['x'])
  await act(async () => { done(blob) })
  expect(encodeUnderLimit).toHaveBeenCalledTimes(1)
  expect(encodeUnderLimit).toHaveBeenCalledWith({ fake: 'canvas' })
  expect(onReady).toHaveBeenCalledWith(blob); expect(onNext).toHaveBeenCalledTimes(1)
})

it('an encode failure shows its message and stays on the step', async () => {
  const { ApiError } = await import('../lib/api')
  encodeUnderLimit.mockRejectedValue(new ApiError('bad_image'))
  await mount()
  await act(async () => { nextBtn().click() })
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('이미지 형식이나 크기가 맞지 않아요')
  expect(onNext).not.toHaveBeenCalled(); expect(nextBtn().disabled).toBe(false)
})

it('already encoded and unchanged: 다음 goes on without encoding again', async () => {
  await mount(true)
  await act(async () => { nextBtn().click() })
  expect(encodeUnderLimit).not.toHaveBeenCalled(); expect(onNext).toHaveBeenCalledTimes(1)
})

it('a pointer that lost capture does not turn the next single touch into a pinch', async () => {
  await mount()
  ptr('pointerdown', 1, 0, 0)
  ptr('lostpointercapture', 1, 0, 0)
  ptr('pointerdown', 2, 100, 100)
  ptr('pointermove', 2, 300, 100)
  expect(shown().z).toBe(1) // a stale pointer 1 would make this a pinch with z > 1
  expect(shown().ox).toBeGreaterThan(0) // a drag
})
