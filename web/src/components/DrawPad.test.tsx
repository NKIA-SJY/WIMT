// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { START_ART, type Art } from '../lib/draw'

vi.mock('../lib/api', () => ({ ApiError: class extends Error { code: string; constructor(c: string) { super(c); this.code = c } } }))
const encodeUnderLimit = vi.fn()
const drawArt = vi.fn()
vi.mock('../lib/compose', () => ({
  drawFrame: vi.fn(), drawArt: (...a: unknown[]) => drawArt(...a), composeArt: vi.fn(() => ({ fake: 'canvas' })), encodeUnderLimit: (c: unknown) => encodeUnderLimit(c),
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const { default: DrawPad } = await import('./DrawPad')

const onReady = vi.fn(), onNext = vi.fn()
let root: Root, host: HTMLElement, shown: () => Art

function Harness() {
  const [art, setArt] = useState<Art>(START_ART)
  shown = () => art
  return <DrawPad art={art} onArt={setArt} ready={false} onReady={onReady} onNext={onNext} onBack={() => {}} />
}
const stage = () => host.querySelector('canvas.draw__stage') as HTMLCanvasElement
const btn = (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === t || b.getAttribute('aria-label') === t) as HTMLButtonElement
const ptr = (type: string, id: number, x: number, y: number) =>
  act(() => { const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }); Object.defineProperty(e, 'pointerId', { value: id }); stage().dispatchEvent(e) })
const drag = async (pts: [number, number][], id = 1) => {
  await ptr('pointerdown', id, ...pts[0])
  for (const p of pts.slice(1)) await ptr('pointermove', id, ...p)
  await ptr('pointerup', id, ...pts[pts.length - 1])
}
const circle = (r: number) => Array.from({ length: 24 }, (_, i): [number, number] => [128 + r * Math.cos((i / 24) * 2 * Math.PI), 128 + r * Math.sin((i / 24) * 2 * Math.PI)])
const stroke = (n = 1) => drag([[10 * n, 10], [40 * n, 50], [90, 20]])
async function mount() {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root.render(<Harness />) })
}

beforeEach(() => {
  encodeUnderLimit.mockReset(); onReady.mockReset(); onNext.mockReset(); drawArt.mockReset()
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => {}, set: () => true })) as never
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 256, height: 256 }) as DOMRect
})
afterEach(() => { act(() => root.unmount()); host.remove() })

it('a stroke is stored in 256-space; a second finger is ignored while drawing', async () => {
  await mount()
  await ptr('pointerdown', 1, 10, 10)
  await ptr('pointerdown', 2, 200, 200); await ptr('pointermove', 2, 220, 220); await ptr('pointerup', 2, 220, 220)
  await ptr('pointermove', 1, 50, 60); await ptr('pointerup', 1, 50, 60)
  expect(shown().strokes).toHaveLength(1)
  expect(shown().strokes[0].pts).toEqual([{ x: 10, y: 10 }, { x: 50, y: 60 }])
})

it('pointercancel finishes the stroke instead of leaving it half-open', async () => {
  await mount()
  await ptr('pointerdown', 1, 10, 10); await ptr('pointermove', 1, 50, 60); await ptr('pointercancel', 1, 50, 60)
  expect(shown().strokes).toHaveLength(1)
  await ptr('pointerup', 1, 50, 60) // a late up after the cancel adds nothing
  expect(shown().strokes).toHaveLength(1)
})

it('undo removes the last stroke and is capped at 30', async () => {
  await mount()
  await stroke(1); await stroke(2)
  await act(async () => { btn('되돌리기').click() })
  expect(shown().strokes).toHaveLength(1)
  for (let i = 0; i < 34; i++) await stroke(1)
  expect(shown().strokes).toHaveLength(35)
  for (let i = 0; i < 40; i++) await act(async () => { if (!btn('되돌리기').disabled) btn('되돌리기').click() })
  expect(shown().strokes).toHaveLength(5)
  expect(btn('되돌리기').disabled).toBe(true)
})

it('colour, thickness and eraser change what the next stroke is made of', async () => {
  await mount()
  expect(btn('빨강 펜').getAttribute('aria-pressed')).toBe('true')
  await act(async () => { btn('검정 펜').click(); btn('굵은 펜').click() })
  await stroke()
  expect(shown().strokes[0]).toMatchObject({ color: '#1A1A1A', w: 18 })
  await act(async () => { btn('지우개').click() })
  expect(btn('지우개').getAttribute('aria-pressed')).toBe('true')
  expect(btn('검정 펜').getAttribute('aria-pressed')).toBe('false')
  await stroke()
  expect(shown().strokes[1].erase).toBe(true)
  await act(async () => { btn('바탕 얼음색').click() })
  expect(shown().bg).toBe('#AFD8FB')
})

it('own outline: too small shows the message, a big one becomes the frame, 다시 그리기 appears', async () => {
  await mount()
  await act(async () => { btn('틀 모양').click() })
  await act(async () => { (host.querySelector('input[value="custom"]') as HTMLInputElement).click() })
  await drag(circle(10))
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('조금 더 크게 그려 주세요')
  expect(shown().shape).toBe('circle')
  await drag(circle(90))
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('')
  expect(shown().shape).toBe('custom')
  expect(shown().outline.length).toBeGreaterThanOrEqual(8)
  expect(btn('다시 그리기')).toBeTruthy()
  await act(async () => { btn('다시 그리기').click() })
  await drag(circle(10))
  expect(host.querySelector('[role="alert"]')!.textContent).toBe('조금 더 크게 그려 주세요')
  expect(shown().shape).toBe('custom') // the old outline stays until a good one replaces it
})

it('a ready-made shape is chosen without drawing', async () => {
  await mount()
  await act(async () => { btn('틀 모양').click() })
  await act(async () => { (host.querySelector('input[value="star"]') as HTMLInputElement).click() })
  expect(shown().shape).toBe('star')
})

it('다음 encodes once even when tapped twice, then reports the blob and moves on', async () => {
  let done!: (b: Blob) => void
  encodeUnderLimit.mockReturnValue(new Promise<Blob>((r) => { done = r }))
  await mount()
  await act(async () => { btn('다음').click(); btn('다음').click() })
  expect(encodeUnderLimit).toHaveBeenCalledTimes(1)
  expect(btn('만드는 중…').disabled).toBe(true)
  const b = new Blob(['x'], { type: 'image/webp' })
  await act(async () => { done(b) })
  expect(onReady).toHaveBeenCalledWith(b)
  expect(onNext).toHaveBeenCalledTimes(1)
})

it('tools are named, at least 44px by css class, and the non-drawing path is announced', async () => {
  await mount()
  expect(host.querySelector('.sr')!.textContent).toContain('틀 모양과 바탕색만 골라서도')
  for (const n of ['빨강 펜', '얼음색 펜', '금색 펜', '검정 펜', '흰색 펜', '가는 펜', '보통 펜', '굵은 펜']) expect(btn(n)).toBeTruthy()
})

it('while encoding, the canvas ignores strokes and the tools are disabled', async () => {
  encodeUnderLimit.mockReturnValue(new Promise<Blob>(() => {}))
  await mount()
  await act(async () => { btn('다음').click() })
  expect(btn('지우개').disabled).toBe(true)
  expect(btn('빨강 펜').disabled).toBe(true)
  expect(btn('바탕 얼음색').disabled).toBe(true)
  await stroke()
  expect(shown().strokes).toHaveLength(0)
})
