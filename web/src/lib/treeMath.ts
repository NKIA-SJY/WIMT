import type { Color, Shape } from './api'

export const SHAPES: { id: Shape; label: string }[] = [
  { id: 'classic', label: '클래식' }, { id: 'round', label: '둥근' }, { id: 'slim', label: '날씬한' },
]
// red/ice/ink are DESIGN.md tokens; green and gold are not in the tokens, chosen to sit with them.
export const COLORS: { id: Color; label: string; hex: string }[] = [
  { id: 'red', label: '빨강', hex: '#E33529' }, { id: 'green', label: '초록', hex: '#3C7A57' },
  { id: 'ice', label: '얼음', hex: '#AFD8FB' }, { id: 'ink', label: '먹', hex: '#1A1A1A' },
  { id: 'gold', label: '금색', hex: '#D9A62E' },
]
export const ASPECT: Record<Shape, number> = { classic: 962 / 1200, round: 911 / 1200, slim: 585 / 1200 }

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const pinchZoom = (z0: number, d0: number, d: number) => clamp(z0 * (d / d0), 1, 3)

/** Pan limit: the scaled content may not leave a gap inside the viewport; smaller content stays centred. */
export const clampPan = (pan: number, content: number, view: number) => {
  const m = Math.max(0, (content - view) / 2)
  return clamp(pan, -m, m) + 0 // +0 turns -0 into 0
}

/** Client point -> 0..1 inside the (already transformed) tree box rect. */
export const toTreeCoords = (cx: number, cy: number, r: { left: number; top: number; width: number; height: number }) => ({
  x: clamp((cx - r.left) / r.width, 0, 1), y: clamp((cy - r.top) / r.height, 0, 1),
})

const masks = new Map<Shape, Promise<((x: number, y: number) => number) | null>>()
/** Alpha (0..1) sampler for a shape's silhouette mask; null where canvas is unavailable (jsdom). */
export function loadMask(shape: Shape) {
  let p = masks.get(shape)
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const w = 160, h = Math.round(w / ASPECT[shape])
          const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })
          if (!ctx) return resolve(null)
          ctx.drawImage(img, 0, 0, w, h)
          const d = ctx.getImageData(0, 0, w, h).data
          resolve((x, y) => d[((Math.min(h - 1, Math.floor(y * h)) * w) + Math.min(w - 1, Math.floor(x * w))) * 4 + 3] / 255)
        } catch { resolve(null) }
      }
      img.onerror = () => resolve(null)
      img.src = `/trees/${shape}-mask.webp`
    })
    masks.set(shape, p)
  }
  return p
}
