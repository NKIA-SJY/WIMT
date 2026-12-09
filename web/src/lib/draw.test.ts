import { expect, it, vi } from 'vitest'

class FakePath { d: string; constructor(d = '') { this.d = d } }
vi.stubGlobal('Path2D', FakePath)
const { closePath, simplify, addStroke, undoStroke, START_ART, MAX_UNDO, PEN_COLORS, WIDTHS } = await import('./draw')

const circle = (n: number, r: number) =>
  Array.from({ length: n }, (_, i) => ({ x: 100 + r * Math.cos((2 * Math.PI * i) / n), y: 100 + r * Math.sin((2 * Math.PI * i) / n) }))

it('closePath: fewer than 8 points is null', () => {
  expect(closePath(circle(5, 80))).toBeNull()
})
it('closePath: a small circle (box under 40x40) is null', () => {
  expect(closePath(circle(32, 15))).toBeNull()
})
it('closePath: a big circle of 32 points ends where it started', () => {
  const pts = circle(32, 80)
  const out = closePath(pts)!
  expect(out).not.toBeNull()
  expect(out[out.length - 1]).toEqual(out[0])
  expect(out).toHaveLength(33)
})
it('closePath: a back-and-forth line has a big box but no area, so it is null', () => {
  const zig = Array.from({ length: 20 }, (_, i) => ({ x: 20 + (i % 2) * 150, y: 100 + (i % 2 ? 0.5 : 0) + i }))
  expect(closePath(zig)).toBeNull()
})
it('simplify drops points on a straight line and keeps the corners', () => {
  const line = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  expect(simplify(line)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])
})

it('palette: 5 pen colours, 3 thicknesses', () => {
  expect(PEN_COLORS).toHaveLength(5)
  expect(WIDTHS).toHaveLength(3)
})
it('undo depth is capped at 30: older strokes stay drawn but can no longer be undone', () => {
  let art = START_ART
  for (let i = 0; i < 35; i++) art = addStroke(art, { pts: [{ x: i, y: i }], color: '#000', w: 4 })
  expect(art.strokes).toHaveLength(35)
  for (let i = 0; i < 40; i++) art = undoStroke(art)
  expect(art.strokes).toHaveLength(35 - MAX_UNDO)
  expect(undoStroke(START_ART)).toBe(START_ART)
})
