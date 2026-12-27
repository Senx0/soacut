import { expect, it } from 'vitest'
import { pageLink, readRoute, writeRoute } from '../src/route.ts'

it.each([
  '#/',
  '#/example',
  '#/example/map?start=staff-laptops',
  '#/example?target=payroll&at=2027-05-01',
  '#/company/records/evidence',
  '#/company/data/connections',
  '#/company/start',
  '#/guide',
])('%s survives a round trip', (hash) => expect(writeRoute(readRoute(hash))).toBe(hash))
it('links from before there was a front page still lead to the fictional company', () => {
  expect(readRoute('#/map?start=staff-laptops')).toMatchObject({ page: 'example', view: 'map', start: 'staff-laptops' })
  expect(readRoute('#/records/evidence')).toMatchObject({ page: 'example', view: 'records', tab: 'evidence' })
  expect(readRoute('#/?target=payroll')).toMatchObject({ page: 'example', view: 'results', target: 'payroll' })
})
it('falls back when the link is wrong', () => {
  const home = { page: 'home', view: 'results', tab: 'controls' }
  expect(readRoute('')).toEqual(home)
  expect(readRoute('#/nope?at=2027-02-30')).toEqual(home)
  expect(readRoute('#/example/records/nope?at=2027-99-99')).toEqual({ ...home, page: 'example', view: 'records' })
  // The fictional company is not filled in by anyone.
  expect(readRoute('#/example/data').view).toBe('results')
})
it('links to a page and to a part of it', () => {
  expect(pageLink('company')).toBe('#/company')
  expect(pageLink('example', 'records', 'risks')).toBe('#/example/records/risks')
  expect(pageLink('company', 'data', 'org')).toBe('#/company/data/org')
})
