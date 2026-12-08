// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { consumeNext, loginRedirect, rememberNext, safeNext } from './redirect'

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

it('loginRedirect carries the path in ?next=', () => {
  expect(loginRedirect('/t/abc?x=1')).toBe('/?next=%2Ft%2Fabc%3Fx%3D1')
  expect(loginRedirect('//evil.com')).toBe('/?next=%2Fme')
})
