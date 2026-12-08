// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { consumeNext, rememberNext, safeNext } from './redirect'

beforeEach(() => sessionStorage.clear())

it('remembers once, then falls back to /me', () => {
  rememberNext('/t/abc')
  expect(consumeNext()).toBe('/t/abc')
  expect(consumeNext()).toBe('/me')
})
it('rejects external paths', () => {
  for (const bad of ['https://evil.com', '//evil.com', '/\\evil.com', null, undefined]) {
    rememberNext(bad as string)
    expect(consumeNext()).toBe('/me')
    expect(safeNext(bad)).toBeNull()
  }
})
it('consumeNext prefers an explicit ?next= value', () => {
  rememberNext('/sent')
  expect(consumeNext('/t/xyz')).toBe('/t/xyz')
  expect(consumeNext()).toBe('/me')
})
