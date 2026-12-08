import { ApiError } from './api'

const MAX_SIDE = 1024
const OPTS = { imageOrientation: 'from-image', resizeQuality: 'high' } as const

/** Decode a user photo (EXIF-rotated), shrinking anything over 1024px on its long side first. */
export async function loadPhoto(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith('image/')) throw new ApiError('bad_photo')
  try {
    const full = await createImageBitmap(file, { imageOrientation: OPTS.imageOrientation })
    const { width: w, height: h } = full
    if (Math.max(w, h) <= MAX_SIDE) return full
    full.close() // never keep a 48MP bitmap alive next to its small copy
    const k = MAX_SIDE / Math.max(w, h)
    const rw = Math.max(1, Math.round(w * k)), rh = Math.max(1, Math.round(h * k))
    const small = await createImageBitmap(file, { ...OPTS, resizeWidth: rw, resizeHeight: rh })
    if (small.width <= MAX_SIDE * 1.01) return small
    // Older Safari ignores the resize options: shrink through a canvas instead.
    const cv = Object.assign(document.createElement('canvas'), { width: rw, height: rh })
    cv.getContext('2d')!.drawImage(small, 0, 0, rw, rh)
    small.close()
    return await createImageBitmap(cv)
  } catch (e) {
    throw e instanceof ApiError ? e : new ApiError('bad_photo')
  }
}
