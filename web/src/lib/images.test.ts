import { expect, it, vi } from 'vitest'

vi.mock('./config', () => ({ WORKER_URL: 'https://w.example' }))
const { imageUrl } = await import('./images')

it('maps the three key kinds', () => {
  expect(imageUrl('preset-03')).toBe('/ornaments/preset-03.webp')
  expect(imageUrl('u_abc')).toBe('https://w.example/img/u_abc')
  expect(imageUrl('removed')).toBe('/ornaments/preset-01.webp')
})
