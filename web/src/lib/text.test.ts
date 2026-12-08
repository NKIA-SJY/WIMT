import { expect, it } from 'vitest'
import { charCount, fmtDate } from './text'

it('counts code points', () => {
  expect(charCount('😀'.repeat(1000))).toBe(1000)
  expect(charCount('가\n나')).toBe(3)
})

it('formats dates in KST across the UTC day boundary', () => {
  expect(fmtDate('2026-12-24T16:30:00Z')).toContain('12월 25일')
})
