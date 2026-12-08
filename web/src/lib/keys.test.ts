import { describe, expect, it } from 'vitest'
import { extractShareKey, isValidShareKey } from './keys'

const k = 'AbCdEfGhIjKlMnOpQrSt_-'
describe('keys', () => {
  it('validates 22-char keys', () => {
    expect(k).toHaveLength(22)
    expect(isValidShareKey(k)).toBe(true)
    expect(isValidShareKey(k.slice(1))).toBe(false)
    expect(isValidShareKey(k + 'a')).toBe(false)
    for (const bad of ["'", ' ', '가']) expect(isValidShareKey(k.slice(1) + bad)).toBe(false)
  })
  it('extracts from url or bare key', () => {
    expect(extractShareKey(`https://x.pages.dev/t/${k}`)).toBe(k)
    expect(extractShareKey(` ${k} `)).toBe(k)
    expect(extractShareKey(k)).toBe(k)
    expect(extractShareKey(`https://x.pages.dev/me/${k}`)).toBeNull()
    expect(extractShareKey('https://x.pages.dev/t/short')).toBeNull()
  })
})
