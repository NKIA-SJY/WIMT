import { expect, it } from 'vitest'
import { remainingMs } from './countdown'

const server = '2026-12-24T12:00:00Z'
const target = '2026-12-25T00:00:00Z'
const fetchedAt = Date.parse('2026-12-24T12:00:00Z')

it('uses server time even when the local clock is 3h fast', () => {
  const skew = 3 * 3600_000
  expect(remainingMs(server, fetchedAt + skew, target, fetchedAt + skew + 1000)).toBe(12 * 3600_000 - 1000)
})
it('is 0 once passed', () => {
  expect(remainingMs(server, fetchedAt, target, fetchedAt + 48 * 3600_000)).toBe(0)
})

import { formatRemaining } from './countdown'
it('formats days and h:m:s', () => {
  expect(formatRemaining(16 * 86400_000 + 8 * 3600_000 + 12 * 60_000 + 41_000)).toBe('16일 08:12:41')
  expect(formatRemaining(3661_000)).toBe('01:01:01')
  expect(formatRemaining(0)).toBe('00:00:00')
})
