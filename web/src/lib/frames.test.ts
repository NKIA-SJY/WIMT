import { expect, it, vi } from 'vitest'

class FakePath { d: string; constructor(d = "") { this.d = d } }
vi.stubGlobal('Path2D', FakePath)
const { FRAMES, FRAME_LABELS } = await import('./frames')

it('has the five shapes, each a Path2D scaled by size', () => {
  expect(Object.keys(FRAMES).sort()).toEqual(['bell', 'circle', 'heart', 'sock', 'star'])
  for (const k of Object.keys(FRAMES) as (keyof typeof FRAMES)[]) {
    const p = FRAMES[k](200) as unknown as FakePath
    expect(p).toBeInstanceOf(FakePath)
    const nums = (p.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
    expect(Math.max(...nums)).toBeLessThanOrEqual(200)
    expect(Math.min(...nums)).toBeGreaterThanOrEqual(0)
  }
  expect(FRAME_LABELS).toEqual({ circle: '원', star: '별', heart: '하트', bell: '종', sock: '양말' })
})
