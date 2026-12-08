import { clamp, clampPan, pinchZoom } from './treeMath'

/** Photo placement inside the frame box (box = 1): zoom over the cover scale, offset of the photo centre from the box centre. */
export type Fit = { z: number; ox: number; oy: number }
export const START_FIT: Fit = { z: 1, ox: 0, oy: 0 }

/** Photo size in box units: at z = 1 the short side exactly fills the box (cover-fit). */
export const fitSize = (pw: number, ph: number, z: number) => {
  const s = Math.min(pw, ph)
  return { w: (pw * z) / s, h: (ph * z) / s }
}

/** The photo may never leave a gap inside the frame box. */
export function clampFit(f: Fit, pw: number, ph: number): Fit {
  const { w, h } = fitSize(pw, ph, f.z)
  return { z: f.z, ox: clampPan(f.ox, w, 1), oy: clampPan(f.oy, h, 1) }
}

export const nudgeZoom = (f: Fit, pw: number, ph: number, factor: number) =>
  clampFit({ ...f, z: clamp(f.z * factor, 1, 3) }, pw, ph)

export const pinchFit = (f: Fit, pw: number, ph: number, z0: number, d0: number, d: number) =>
  clampFit({ ...f, z: pinchZoom(z0, d0, d) }, pw, ph)
