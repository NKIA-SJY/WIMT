import { FRAMES, type FrameKey } from './frames'

export type Pt = { x: number; y: number }
/** Strokes live in a 256x256 space; `erase` strokes paint the background colour, so changing the fill later keeps erased spots clean. */
export type Stroke = { pts: Pt[]; color: string; w: number; erase?: boolean }
/** `baked` oldest strokes are still drawn but no longer undoable, which keeps undo depth at MAX_UNDO without losing ink. */
export type Art = { shape: FrameKey | 'custom'; outline: Pt[]; strokes: Stroke[]; baked: number; bg: string }

export const SPACE = 256
export const MAX_UNDO = 30
const MIN_AREA = 400
export const PAPER = '#FDFAF5'
// red/ice are DESIGN.md tokens, gold is the tree gold from treeMath COLORS; the tree green is left out to keep five.
export const PEN_COLORS = [
  { hex: '#E33529', label: '빨강' }, { hex: '#AFD8FB', label: '얼음색' }, { hex: '#D9A62E', label: '금색' },
  { hex: '#1A1A1A', label: '검정' }, { hex: '#FFFFFF', label: '흰색' },
] as const
export const FILLS = [{ hex: PAPER, label: '종이색' }, ...PEN_COLORS]
export const WIDTHS = [{ w: 4, label: '가는 펜' }, { w: 9, label: '보통 펜' }, { w: 18, label: '굵은 펜' }] as const
export const START_ART: Art = { shape: 'circle', outline: [], strokes: [], baked: 0, bg: PAPER }

/** Fewer than 8 points, a box under 40x40 or an enclosed area under 400 is too small to be a frame (null); otherwise the outline closed on its first point. */
export function closePath(points: Pt[]): Pt[] | null {
  if (points.length < 8) return null
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
  if (Math.max(...xs) - Math.min(...xs) < 40 || Math.max(...ys) - Math.min(...ys) < 40) return null
  // A back-and-forth line has a big box but encloses nothing: its clip would be empty.
  let twice = 0
  for (let i = 0; i < points.length; i++) { const a = points[i], b = points[(i + 1) % points.length]; twice += a.x * b.y - b.x * a.y }
  if (Math.abs(twice) / 2 < MIN_AREA) return null
  return [...points, points[0]]
}

/** Ramer-Douglas-Peucker. */
export function simplify(points: Pt[], tolerance = 1.5): Pt[] {
  if (points.length < 3) return points
  const a = points[0], b = points[points.length - 1]
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  let far = 0, at = 0
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const d = len ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len : Math.hypot(p.x - a.x, p.y - a.y)
    if (d > far) { far = d; at = i }
  }
  if (far <= tolerance) return [a, b]
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)]
}

export const addStroke = (a: Art, s: Stroke): Art => {
  const strokes = [...a.strokes, s]
  return { ...a, strokes, baked: Math.max(a.baked, strokes.length - MAX_UNDO) }
}
export const undoStroke = (a: Art): Art => (a.strokes.length > a.baked ? { ...a, strokes: a.strokes.slice(0, -1) } : a)

/** The frame outline as a Path2D for a square of `size` px. */
export function artPath(a: Art, size: number): Path2D {
  if (a.shape !== 'custom') return FRAMES[a.shape](size)
  const k = size / SPACE
  return new Path2D(`M${a.outline.map((p) => `${+(p.x * k).toFixed(2)} ${+(p.y * k).toFixed(2)}`).join(' L')} Z`)
}

/** Strokes are scaled from 256-space to `size`; clipping is the caller's job. */
export function paintStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], bg: string, size: number) {
  const k = size / SPACE
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  for (const s of strokes) {
    ctx.strokeStyle = s.erase ? bg : s.color
    ctx.lineWidth = s.w * k
    ctx.beginPath()
    const [first, ...rest] = s.pts
    ctx.moveTo(first.x * k, first.y * k)
    if (!rest.length) ctx.lineTo(first.x * k, first.y * k) // a tap is a dot
    for (const p of rest) ctx.lineTo(p.x * k, p.y * k)
    ctx.stroke()
  }
}
