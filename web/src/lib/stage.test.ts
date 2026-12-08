import { expect, it } from 'vitest'
import { stageScale, treeStage } from './stage'

it('maps counts to stages', () => {
  const cases = [[0, 1], [10, 1], [11, 2], [30, 2], [31, 3], [60, 3], [61, 4], [100, 4]] as const
  for (const [n, s] of cases) expect(treeStage(n)).toBe(s)
  expect([1, 2, 3, 4].map((s) => stageScale(s as 1))).toEqual([1, 1.35, 1.7, 2.1])
})
