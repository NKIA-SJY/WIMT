import { describe, expect, it } from 'vitest'
import { imageInfo } from '../src/image-info'
import { png, vp8, vp8l, vp8x } from './fixtures'

describe('imageInfo', () => {
  it('png', () => expect(imageInfo(png(1, 1))).toEqual({ type: 'png', width: 1, height: 1 }))
  it('vp8l 256', () => expect(imageInfo(vp8l(256, 256))).toEqual({ type: 'webp', width: 256, height: 256 }))
  it('vp8x 256', () => expect(imageInfo(vp8x(256, 256))).toEqual({ type: 'webp', width: 256, height: 256 }))
  it('vp8 lossy', () => expect(imageInfo(vp8(200, 100))).toEqual({ type: 'webp', width: 200, height: 100 }))
  it('257 returned as is', () => {
    expect(imageInfo(vp8l(257, 10))).toEqual({ type: 'webp', width: 257, height: 10 })
    expect(imageInfo(png(10, 257))?.height).toBe(257)
  })
  it('rejects others', () => {
    expect(imageInfo(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull()
    expect(imageInfo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]))).toBeNull()
    expect(imageInfo(new Uint8Array(40).fill(7))).toBeNull()
    expect(imageInfo(new Uint8Array(0))).toBeNull()
  })
})
