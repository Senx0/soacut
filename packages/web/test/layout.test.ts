import { describe, expect, it } from 'vitest'
import { baydar } from '../../core/test/sample.ts'
import { drawMap, layoutMap, type Layout, type MapEdge } from '../src/layout.ts'

const model = baydar(),
  assets = model.assets.map((a) => a.id),
  all = ['internet', ...assets],
  edges: MapEdge[] = model.connections.map((c) => ({ id: c.id, from: c.from, to: c.to, weight: 1 }))
const edge = (from: string, to: string): MapEdge => ({ id: `${from}-${to}`, from, to, weight: 1 })
const rowOf = (layout: Layout, id: string) => layout.places.get(id)!.row

/** Everything that takes a cell, boxes and passing lines alike, must be at least one column from its neighbour. */
function closest(layout: Layout) {
  const rows = new Map<number, number[]>()
  for (const p of [...layout.places.values(), ...[...layout.lanes.values()].flat()])
    rows.set(p.row, [...(rows.get(p.row) ?? []), p.x])
  return Math.min(
    ...[...rows.values()].map((xs) => {
      const sorted = xs.sort((a, b) => a - b)
      return Math.min(Infinity, ...sorted.slice(1).map((x, i) => x - sorted[i]!))
    }),
  )
}
/** The same numbers every run, so a failure can be repeated. */
function random(seed: number) {
  let s = seed
  return () => (s = (s * 48271) % 2147483647) / 2147483647
}

describe('rows', () => {
  const layout = layoutMap(all, edges, ['internet'])
  it('count steps from the start', () => {
    const rows = assets.map((id) => [id, rowOf(layout, id)])
    expect(Object.fromEntries(rows)).toEqual({
      'vpn-staff': 1,
      'vpn-contractors': 1,
      'web-store': 1,
      'staff-laptops': 1,
      'dev-laptops': 1,
      'app-server': 2,
      'legacy-server': 2,
      'jump-host': 2,
      payroll: 2,
      'code-repo': 2,
      'customers-db': 3,
      backups: 3,
    })
    expect([rowOf(layout, 'internet'), layout.columns, layout.rows]).toEqual([0, 5, 4])
  })
  it('put what the start cannot reach below it, and boxes without connections last', () => {
    const moved = layoutMap([...all, 'printer'], edges, ['dev-laptops'])
    expect([rowOf(moved, 'dev-laptops'), rowOf(moved, 'code-repo'), rowOf(moved, 'internet')]).toEqual([0, 1, 1])
    expect(rowOf(moved, 'printer')).toBe(moved.rows - 1)
  })
  it('survive a loop that nothing leads into', () => {
    const loop = layoutMap(['s', 'a', 'b', 'c'], [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')], ['s'])
    expect(['a', 'b', 'c'].map((id) => rowOf(loop, id))).toEqual([1, 2, 3])
  })
})

describe('order', () => {
  it('avoids a crossing that can be avoided', () => {
    const { places } = layoutMap(
      ['s', 'a', 'b', 'x', 'y'],
      [edge('s', 'a'), edge('s', 'b'), edge('a', 'y'), edge('b', 'x')],
      ['s'],
    )
    const left = (p: string, q: string) => places.get(p)!.x < places.get(q)!.x
    expect(left('a', 'b')).toBe(left('y', 'x'))
  })
  it('gives a long connection a free cell in every row it passes', () => {
    const chain = ['s', 'a', 'b', 'c', 'd']
    const layout = layoutMap(chain, [...chain.slice(1).map((id, i) => edge(chain[i]!, id)), edge('d', 's')], ['s'])
    expect(layout.lanes.get('d-s')!.map((p) => p.row)).toEqual([3, 2, 1])
    expect(closest(layout)).toBeGreaterThanOrEqual(2)
  })
  it('never puts two things in one place, whatever the network looks like', () => {
    const next = random(7)
    for (let run = 0; run < 60; run++) {
      const ids = Array.from({ length: 2 + Math.floor(next() * 45) }, (_, i) => `n${i}`),
        pick = () => ids[Math.floor(next() * ids.length)]!
      const links = Array.from({ length: Math.floor(next() * ids.length * 2) }, (_, i) => ({
        ...edge(pick(), pick()),
        id: `e${i}`,
      })).filter((e) => e.from !== e.to)
      const layout = layoutMap(ids, links, ['n0'])
      expect(layout.places.size).toBe(ids.length)
      expect(closest(layout)).toBeGreaterThanOrEqual(2)
      expect(layoutMap(ids, links, ['n0'])).toEqual(layout)
      const { width, height, box, boxes, lines } = drawMap(layout, links, 328, new Set(ids.slice(-3)))
      for (const b of boxes) {
        expect(Math.min(b.left, b.top)).toBeGreaterThanOrEqual(0)
        expect(b.left + box.width).toBeLessThanOrEqual(width)
        expect(b.top + box.height).toBeLessThanOrEqual(height)
      }
      expect(lines.map((l) => l.id)).toEqual(links.map((e) => e.id))
      expect(JSON.stringify(lines)).not.toMatch(/NaN|null/)
    }
  })
})

describe('drawing', () => {
  const layout = layoutMap(all, edges, ['internet']),
    round = new Set(model.assets.filter((a) => a.crown_jewel).map((a) => a.id))
  it('fills a wide panel, and grows past a narrow one instead of squeezing the names', () => {
    const wide = drawMap(layout, edges, 1160, round),
      narrow = drawMap(layout, edges, 328, round)
    expect([wide.width, wide.box.width]).toEqual([1160, 136])
    expect(narrow.box.width).toBe(96)
    expect(narrow.width).toBeGreaterThan(328)
  })
  it('ends every line at its own box', () => {
    const d = drawMap(layout, edges, 1160, round)
    for (const { id, tip } of d.lines) {
      const target = d.boxes.find((b) => b.id === edges.find((e) => e.id === id)!.to)!
      expect(tip.x).toBeGreaterThan(target.left)
      expect(tip.x).toBeLessThan(target.left + d.box.width)
      expect([target.top - 2, target.top + d.box.height + 2]).toContain(tip.y)
      expect(tip.turn).toBe(tip.y < target.top ? 0 : 180)
    }
  })
  it('spreads lines that reach the same box, so none hides another', () => {
    const d = drawMap(layout, edges, 1160, round),
      into = edges.filter((e) => e.to === 'app-server').map((e) => d.lines.find((l) => l.id === e.id)!.tip.x)
    expect(new Set(into).size).toBe(3)
  })
  it('joins neighbours in one row sideways', () => {
    const pair = [edge('s', 'a'), edge('s', 'b'), edge('a', 'b')],
      d = drawMap(layoutMap(['s', 'a', 'b'], pair, ['s']), pair, 700, new Set())
    expect(Math.abs(d.lines[2]!.tip.turn)).toBe(90)
  })
})
