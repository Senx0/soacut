import { expect, it } from 'vitest'
import { readRoute, writeRoute } from '../src/route.ts'

it.each(['#/', '#/map?start=staff-laptops', '#/records/evidence', '#/?target=payroll&at=2027-05-01'])(
  '%s survives a round trip',
  (hash) => expect(writeRoute(readRoute(hash))).toBe(hash),
)
it('falls back when the link is wrong', () => {
  expect(readRoute('')).toEqual({ page: 'results', tab: 'controls' })
  expect(readRoute('#/nope?at=2027-02-30')).toEqual({ page: 'results', tab: 'controls' })
  expect(readRoute('#/records/nope?at=2027-99-99')).toEqual({ page: 'records', tab: 'controls' })
})
