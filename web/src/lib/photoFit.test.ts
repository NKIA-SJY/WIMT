import { expect, it } from 'vitest'
import { clampFit, fitSize, nudgeZoom } from './photoFit'

it('cover size: the short side exactly fills the frame at zoom 1', () => {
  expect(fitSize(4000, 3000, 1)).toEqual({ w: 4 / 3, h: 1 })
  expect(fitSize(3000, 4000, 2)).toEqual({ w: 2, h: 8 / 3 })
})
it('clamp keeps the photo covering the frame (no gap), centred when it just fits', () => {
  const c = clampFit({ z: 1, ox: 0.5, oy: 0.5 }, 4000, 3000)
  expect(c.ox).toBeCloseTo(1 / 6)
  expect(c.oy).toBe(0)
  expect(clampFit({ z: 1, ox: -9, oy: 9 }, 4000, 3000).ox).toBeCloseTo(-1 / 6)
  expect(clampFit({ z: 2, ox: 9, oy: 9 }, 1000, 1000)).toEqual({ z: 2, ox: 0.5, oy: 0.5 })
})
it('zoom stays within 1..3 and re-clamps the offset', () => {
  expect(nudgeZoom({ z: 3, ox: 1, oy: 1 }, 1000, 1000, 1.25).z).toBe(3)
  const f = nudgeZoom({ z: 2, ox: 0.5, oy: 0.5 }, 1000, 1000, 0.5)
  expect(f).toEqual({ z: 1, ox: 0, oy: 0 })
})
