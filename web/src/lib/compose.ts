import { ApiError } from './api'
import { artPath, PAPER, paintStrokes, type Art, type Stroke } from './draw'
import { FRAMES, type FrameKey } from './frames'
import { clampFit, fitSize, type Fit } from './photoFit'

const WEBP_LIMIT = 40_000
const PNG_LIMIT = 100_000
const QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]
export const INK = '#1A1A1A'

/** Index of the first size within the limit, or -1. */
export const pickQuality = (sizes: number[], limit: number) => sizes.findIndex((s) => s <= limit)

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new ApiError('bad_image'))), type, q))

/** Clip to `path`, let `paint` fill the inside, then ink the outline on top. Outside the shape stays transparent. Shared by photo frames and drawings. */
export function paintShape(ctx: CanvasRenderingContext2D, size: number, path: Path2D, paint: () => void) {
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.clip(path)
  paint()
  ctx.restore()
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(2, size * 0.022)
  ctx.strokeStyle = INK
  ctx.stroke(path)
}

/** Draw the frame: paper fill, photo clipped to the shape, ink outline. */
export function drawFrame(c: HTMLCanvasElement, photo: ImageBitmap | null, fit: Fit, frame: FrameKey) {
  const ctx = c.getContext('2d')!, size = c.width
  paintShape(ctx, size, FRAMES[frame](size), () => {
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, size, size)
    if (photo) {
      const f = clampFit(fit, photo.width, photo.height), { w, h } = fitSize(photo.width, photo.height, f.z)
      ctx.drawImage(photo, (0.5 + f.ox - w / 2) * size, (0.5 + f.oy - h / 2) * size, w * size, h * size)
    }
  })
}

export function composeFrame(photo: ImageBitmap, fit: Fit, frame: FrameKey, size = 256) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size })
  drawFrame(c, photo, fit, frame)
  return c
}

/** Draw a hand-drawn ornament (fill, strokes clipped to the frame, ink outline) on `ctx` for a square of `size` px; `live` is the stroke in progress. */
export function drawArt(ctx: CanvasRenderingContext2D, art: Art, size: number, live?: Stroke) {
  paintShape(ctx, size, artPath(art, size), () => {
    ctx.fillStyle = art.bg
    ctx.fillRect(0, 0, size, size)
    paintStrokes(ctx, live ? [...art.strokes, live] : art.strokes, art.bg, size)
  })
}

export function composeArt(art: Art, size = 256) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size })
  drawArt(c.getContext('2d')!, art, size)
  return c
}

/** WebP <= 40,000 B (quality 0.9 down), else PNG <= 100,000 B when WebP is unsupported; else retry once at 192px. */
export async function encodeUnderLimit(canvas: HTMLCanvasElement, retried = false): Promise<Blob> {
  const first = await toBlob(canvas, 'image/webp', QUALITIES[0])
  if (first.type === 'image/webp') {
    // Ladder: stop at the first quality that fits, so a phone does not encode all nine.
    const sizes = [first.size]
    let best = first
    for (let i = 0; pickQuality(sizes, WEBP_LIMIT) < 0 && i + 1 < QUALITIES.length; i++) {
      best = await toBlob(canvas, 'image/webp', QUALITIES[i + 1])
      sizes.push(best.size)
    }
    if (pickQuality(sizes, WEBP_LIMIT) >= 0) return best
  } else if (first.size <= PNG_LIMIT) return first // Safari: no WebP encoder, PNG came back
  if (retried) throw new ApiError('bad_image')
  const small = Object.assign(document.createElement('canvas'), { width: 192, height: 192 })
  small.getContext('2d')!.drawImage(canvas, 0, 0, 192, 192)
  return encodeUnderLimit(small, true)
}
