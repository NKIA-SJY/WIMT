import { expect, it } from 'vitest'
import { charCount } from './text'

it('counts code points', () => {
  expect(charCount('😀'.repeat(1000))).toBe(1000)
  expect(charCount('가\n나')).toBe(3)
})
