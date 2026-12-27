import { expect, it } from 'vitest'
import { roundedPath } from '../src/line.ts'

it('rounded corners', () =>
  expect(
    roundedPath(
      [
        [10, 0],
        [10, 50],
        [90, 50],
        [90, 100],
      ],
      16,
    ),
  ).toBe('M10 0 L10 34 Q10 50 26 50 L74 50 Q90 50 90 66 L90 100'))
it('repeated points and a single point', () => {
  expect(
    roundedPath(
      [
        [1, 1],
        [1, 1],
        [1, 9],
      ],
      4,
    ),
  ).toBe('M1 1 L1 9')
  expect(roundedPath([[1, 1]], 4)).toBe('')
})
