import { afterEach, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
vi.mock('./config', () => ({ WORKER_URL: 'https://w.example' }))
const { loadPhoto } = await import('./photo')
afterEach(() => vi.unstubAllGlobals())

const bmp = (width: number, height: number) => ({ width, height, close: vi.fn() })

it('rejects non-image files without trying to decode', async () => {
  const cib = vi.fn(); vi.stubGlobal('createImageBitmap', cib)
  await expect(loadPhoto(new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toMatchObject({ code: 'bad_photo' })
  expect(cib).not.toHaveBeenCalled()
})
it('image/heic that cannot be decoded gives bad_photo', async () => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new DOMException('x', 'InvalidStateError')))
  await expect(loadPhoto(new File(['x'], 'a.heic', { type: 'image/heic' }))).rejects.toMatchObject({ code: 'bad_photo' })
})
it('4000x3000 is decoded again with resizeWidth 1024; the full bitmap is closed', async () => {
  const full = bmp(4000, 3000)
  const cib = vi.fn((_f: unknown, o?: { resizeWidth?: number; resizeHeight?: number }) =>
    Promise.resolve(o?.resizeWidth ? bmp(o.resizeWidth, o.resizeHeight!) : full))
  vi.stubGlobal('createImageBitmap', cib)
  const r = await loadPhoto(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
  expect(cib).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ resizeWidth: 1024, resizeHeight: 768, imageOrientation: 'from-image' }))
  expect(cib.mock.calls[0][1]).toEqual({ imageOrientation: 'from-image' }) // EXIF rotation applies to the size probe too
  expect(full.close).toHaveBeenCalled()
  expect(r.width).toBe(1024)
})
it('a photo already <= 1024 is used as decoded, once', async () => {
  const one = bmp(800, 600)
  const cib = vi.fn().mockResolvedValue(one); vi.stubGlobal('createImageBitmap', cib)
  expect(await loadPhoto(new File(['x'], 'a.png', { type: 'image/png' }))).toBe(one)
  expect(cib).toHaveBeenCalledTimes(1)
})

it('canvas fallback: a browser that ignores resize options is shrunk through a canvas', async () => {
  const full = bmp(4000, 3000), ignored = bmp(4000, 3000), out = bmp(1024, 768)
  const cib = vi.fn()
    .mockResolvedValueOnce(full).mockResolvedValueOnce(ignored).mockResolvedValueOnce(out)
  vi.stubGlobal('createImageBitmap', cib)
  const drawImage = vi.fn(), cv = { width: 0, height: 0, getContext: () => ({ drawImage }) }
  vi.stubGlobal('document', { createElement: () => cv })
  const r = await loadPhoto(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
  expect(drawImage).toHaveBeenCalledWith(ignored, 0, 0, 1024, 768)
  expect(ignored.close).toHaveBeenCalled()
  expect(cib).toHaveBeenLastCalledWith(cv)
  expect(r).toBe(out)
})
