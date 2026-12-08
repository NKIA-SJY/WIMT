import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { messageFor } from './errors'

const root = new URL('../../../', import.meta.url)
const sources = [
  ...readdirSync(new URL('supabase/migrations/', root)).map((f) => new URL(`supabase/migrations/${f}`, root)),
  new URL('worker/src/index.ts', root),
  new URL('worker/src/rpc.ts', root),
]
const codes = new Set<string>()
for (const f of sources) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/raise exception '([a-z_]+)'/g)) codes.add(m[1])
  for (const m of src.matchAll(/'error', '([a-z_]+)'/g)) codes.add(m[1])
  for (const m of src.matchAll(/error: '([a-z_]+)'/g)) codes.add(m[1])
}

it('finds the codes', () => {
  expect(codes.size).toBeGreaterThan(15)
})
it.each([...codes])('has a Korean message for %s', (code) => {
  const msg = messageFor(code)
  expect(msg).toMatch(/[가-힣]/)
  expect(msg).not.toBe(messageFor('__unknown__'))
})
it('falls back for unknown codes', () => {
  expect(messageFor('zzz')).toBe('잠시 후 다시 시도해 주세요')
})
it('has the client-only bad_photo message', () => {
  expect(messageFor('bad_photo')).toBe('이 사진은 열 수 없어요. JPG나 PNG로 다시 골라 주세요')
})
