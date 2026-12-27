/** Where everything on the map goes. No drawing library: rows by distance from the start, then few crossings, then short lines. */
export interface MapEdge {
  id: string
  from: string
  to: string
  weight: number // heavier connections are kept straighter
}
/** x counts half columns, so a row with fewer boxes can sit in the middle. */
export interface Place {
  row: number
  x: number
}
export interface Layout {
  columns: number
  rows: number
  places: Map<string, Place>
  /** Free cells for a connection that jumps over whole rows, so it never runs behind a box. */
  lanes: Map<string, Place[]>
}

const mean = (list: [value: number, weight: number][]) =>
  list.reduce((sum, [v, w]) => sum + v * w, 0) / list.reduce((sum, [, w]) => sum + w, 0)

/** Puts one row on the grid: same order, at least one column apart, each as close as possible to where it wants to be. */
function settle(want: number[], slots: number): number[] {
  const n = want.length,
    best: { cost: number; at: number }[][] = []
  for (let i = 0; i < n; i++) {
    let low = { cost: i ? Infinity : 0, at: -1 }
    best.push(
      Array.from({ length: slots }, (_, x) => {
        const before = i && x >= 2 ? best[i - 1]![x - 2]!.cost : Infinity
        if (before < low.cost) low = { cost: before, at: x - 2 }
        return { cost: low.cost + (x - want[i]!) ** 2, at: low.at }
      }),
    )
  }
  let x = best[n - 1]!.reduce((a, b, i, row) => (b.cost < row[a]!.cost ? i : a), 0)
  const result: number[] = []
  for (let i = n - 1; i >= 0; i--) {
    result.unshift(x)
    x = best[i]![x]!.at
  }
  return result
}

export function layoutMap(ids: string[], edges: MapEdge[], start: string[]): Layout {
  const out = new Map<string, string[]>(ids.map((id) => [id, []])),
    linked = new Set(edges.flatMap((e) => [e.from, e.to]))
  for (const e of edges) out.get(e.from)!.push(e.to)

  // 1. The row is the fewest steps from the start. Whatever the start cannot reach begins its own chain in the second row.
  const row = new Map<string, number>()
  const walk = (roots: string[], first: number) => {
    roots.forEach((id) => row.set(id, first))
    for (let level = roots, r = first + 1; level.length; r++)
      level = level.flatMap((id) =>
        out.get(id)!.filter((to) => {
          const fresh = !row.has(to)
          if (fresh) row.set(to, r)
          return fresh
        }),
      )
  }
  walk(
    ids.filter((id) => start.includes(id)),
    0,
  )
  for (;;) {
    const left = ids.filter((id) => linked.has(id) && !row.has(id))
    if (!left.length) break
    const entered = new Set(edges.filter((e) => !row.has(e.from)).map((e) => e.to)),
      roots = left.filter((id) => !entered.has(id))
    walk(roots.length ? roots : [left[0]!], 1)
  }

  // 2. One list per row, with a free cell wherever a connection has to pass through.
  const layers: string[][] = [],
    near = new Map<string, [id: string, weight: number][]>(),
    beside: [string, string][] = [],
    passes = new Map<string, string[]>()
  const add = (id: string, r: number) => {
    ;(layers[r] ??= []).push(id)
    row.set(id, r)
    near.set(id, near.get(id) ?? [])
  }
  const link = (a: string, b: string, weight: number) => {
    near.get(a)!.push([b, weight])
    near.get(b)!.push([a, weight])
  }
  for (const id of ids) if (row.has(id)) add(id, row.get(id)!)
  for (const e of edges) {
    const first = row.get(e.from)!,
      last = row.get(e.to)!,
      step = Math.sign(last - first),
      cells: string[] = []
    if (!step) beside.push([e.from, e.to])
    for (let r = first + step; step && r !== last; r += step) {
      cells.push(`${e.id}#${r}`)
      add(cells.at(-1)!, r)
    }
    const stops = [e.from, ...cells, e.to]
    for (let i = 1; i < stops.length; i++) link(stops[i - 1]!, stops[i]!, e.weight)
    passes.set(e.id, cells)
  }

  // 3. The order inside each row: sort by the neighbours above, then below, and keep the order with the fewest crossings.
  const cost = () => {
    const index = new Map(layers.flatMap((layer) => layer.map((id, i) => [id, i] as const)))
    let total = beside.reduce((sum, [a, b]) => sum + Math.abs(index.get(a)! - index.get(b)!) - 1, 0)
    layers.forEach((layer, r) => {
      const ends = layer.flatMap((id) =>
        near
          .get(id)!
          .filter(([other]) => row.get(other) === r + 1)
          .map(([other]) => index.get(other)!)
          .sort((a, b) => a - b),
      )
      for (let i = 0; i < ends.length; i++)
        for (let j = i + 1; j < ends.length; j++) if (ends[i]! > ends[j]!) total += 2
    })
    return total
  }
  let fewest = cost(),
    best = layers.map((layer) => [...layer])
  const keep = () => {
    const now = cost()
    if (now >= fewest) return false
    fewest = now
    best = layers.map((layer) => [...layer])
    return true
  }
  for (let pass = 0; pass < 8 && fewest; pass++) {
    const down = pass % 2 === 0
    for (let i = 1; i < layers.length; i++) {
      const r = down ? i : layers.length - 1 - i,
        other = r + (down ? -1 : 1),
        index = new Map(layers[other]!.map((id, k) => [id, k / layers[other]!.length]))
      const place = new Map(
        layers[r]!.map((id, k) => {
          const seen = near.get(id)!.filter(([o]) => index.has(o))
          return [id, seen.length ? mean(seen.map(([o, w]) => [index.get(o)!, w])) : k / layers[r]!.length]
        }),
      )
      layers[r]!.sort((a, b) => place.get(a)! - place.get(b)!)
    }
    keep()
  }
  best.forEach((layer, r) => (layers[r] = [...layer]))
  // A few swaps of neighbours clean up what sorting missed. Large maps skip it to stay fast.
  for (let pass = 0; pass < 4 && fewest && ids.length <= 150; pass++) {
    let better = false
    for (const layer of layers)
      for (let i = 1; i < layer.length; i++) {
        const swap = () => ([layer[i - 1], layer[i]] = [layer[i]!, layer[i - 1]!])
        swap()
        if (keep()) better = true
        else swap()
      }
    if (!better) break
  }

  // 4. Columns: start centred, then pull every row toward its neighbours.
  const loose = ids.filter((id) => !row.has(id)),
    columns = Math.max(1, Math.min(4, loose.length), ...layers.map((layer) => layer.length)),
    x = new Map(layers.flatMap((layer) => layer.map((id, i) => [id, columns - layer.length + 2 * i] as const)))
  for (let pass = 0; pass < 8; pass++)
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[pass % 2 ? layers.length - 1 - i : i]!
      const want = layer.map((id) => {
        const seen = near.get(id)!
        return seen.length ? mean(seen.map(([o, w]) => [x.get(o)!, w])) : x.get(id)!
      })
      settle(want, 2 * columns - 1).forEach((at, k) => x.set(layer[k]!, at))
    }

  const places = new Map(ids.filter((id) => row.has(id)).map((id) => [id, { row: row.get(id)!, x: x.get(id)! }]))
  // Boxes with no connection at all go last, in centred rows of their own.
  for (let i = 0; i < loose.length; i += columns)
    loose
      .slice(i, i + columns)
      .forEach((id, k, group) =>
        places.set(id, { row: layers.length + i / columns, x: columns - group.length + 2 * k }),
      )
  return {
    columns,
    rows: layers.length + Math.ceil(loose.length / columns),
    places,
    lanes: new Map([...passes].map(([id, cells]) => [id, cells.map((c) => ({ row: row.get(c)!, x: x.get(c)! }))])),
  }
}

export interface Box {
  id: string
  left: number
  top: number
}
export interface Line {
  id: string
  d: string
  /** The tip of the line, and which way it points: 0 is down. */
  tip: { x: number; y: number; turn: number }
}
export interface Drawing {
  width: number
  height: number
  box: { width: number; height: number }
  boxes: Box[]
  lines: Line[]
}

const PAD = 16,
  BOX_HEIGHT = 56,
  ROW_GAP = 84,
  HEAD = 11 // room for the arrow head or the T
const clamp = (v: number, low: number, high: number) => Math.min(Math.max(v, low), high)

/** Turns the layout into pixels for the room there is. Boxes shrink a little first, then the map becomes wider than the screen. */
export function drawMap(layout: Layout, edges: MapEdge[], available: number, round: Set<string>): Drawing {
  const { columns, rows, places, lanes } = layout,
    height = BOX_HEIGHT
  const width = clamp((available - 2 * PAD - (columns - 1) * 10) / columns, 96, 136),
    pitch = clamp((available - 2 * PAD - width) / Math.max(1, columns - 1), width + 10, width + 72),
    inner = width + (columns - 1) * pitch,
    total = Math.max(available, inner + 2 * PAD)
  const centre = (x: number) => (total - inner) / 2 + width / 2 + (x * pitch) / 2,
    top = (row: number) => PAD + row * (height + ROW_GAP)

  type Side = 'top' | 'bottom' | 'left' | 'right'
  const plans = edges.map((e) => {
    const from = places.get(e.from)!,
      to = places.get(e.to)!,
      stops = lanes.get(e.id) ?? []
    // Neighbours in one row join sideways when there is room to see an arrow, otherwise the line dips below the row.
    const sideways = from.row === to.row && Math.abs(from.x - to.x) === 2 && pitch - width >= 44
    const sides: [Side, Side] = sideways
      ? from.x < to.x
        ? ['right', 'left']
        : ['left', 'right']
      : from.row === to.row
        ? ['bottom', 'bottom']
        : from.row < to.row
          ? ['bottom', 'top']
          : ['top', 'bottom']
    return { ...e, a: from, b: to, stops, sides }
  })

  // Lines that share a side of a box are spread along it, in the order of where they come from, so every one stays visible.
  const ports = new Map<string, { key: string; toward: number }[]>(),
    offset = new Map<string, number>()
  const attach = (box: string, side: Side, key: string, toward: number) => {
    const port = `${box} ${side}`
    ports.set(port, [...(ports.get(port) ?? []), { key, toward }])
  }
  for (const p of plans) {
    attach(p.from, p.sides[0], `${p.id} a`, p.stops[0]?.x ?? p.b.x)
    attach(p.to, p.sides[1], `${p.id} b`, p.stops.at(-1)?.x ?? p.a.x)
  }
  for (const [port, list] of ports) {
    const [box, side] = port.split(' ') as [string, Side],
      flat = side === 'left' || side === 'right' ? height - 24 : round.has(box) ? width - height : width - 28,
      gap = Math.min(18, flat / Math.max(1, list.length - 1))
    list.sort((p, q) => p.toward - q.toward).forEach(({ key }, i) => offset.set(key, (i - (list.length - 1) / 2) * gap))
  }
  const point = (place: Place, side: Side, key: string): [number, number] => {
    const o = offset.get(key)!
    if (side === 'left' || side === 'right')
      return [centre(place.x) + (side === 'left' ? -1 : 1) * (width / 2), top(place.row) + height / 2 + o]
    return [centre(place.x) + o, top(place.row) + (side === 'top' ? 0 : height)]
  }
  const n = (v: number) => Math.round(v * 10) / 10,
    curve = (x1: number, y1: number, x2: number, y2: number) =>
      `C${n(x1)} ${n((y1 + y2) / 2)} ${n(x2)} ${n((y1 + y2) / 2)} ${n(x2)} ${n(y2)}`

  const lines = plans.map(({ id, a, b, stops, sides }): Line => {
    const [x1, y1] = point(a, sides[0], `${id} a`),
      [x2, y2] = point(b, sides[1], `${id} b`),
      start = `M${n(x1)} ${n(y1)}`
    if (sides[1] === 'left' || sides[1] === 'right') {
      const way = sides[1] === 'left' ? 1 : -1
      return {
        id,
        d: `${start} C${n((x1 + x2) / 2)} ${n(y1)} ${n((x1 + x2) / 2)} ${n(y2)} ${n(x2 - way * HEAD)} ${n(y2)}`,
        tip: { x: n(x2 - way * 2), y: n(y2), turn: -90 * way },
      }
    }
    if (a.row === b.row) {
      const dip = y1 + ROW_GAP * 0.7
      return {
        id,
        d: `${start} C${n(x1)} ${n(dip)} ${n(x2)} ${n(dip)} ${n(x2)} ${n(y2 + HEAD)}`,
        tip: { x: n(x2), y: n(y2 + 2), turn: 180 },
      }
    }
    const down = a.row < b.row
    let d = start,
      [x, y] = [x1, y1]
    for (const s of stops) {
      const cx = centre(s.x),
        [enter, leave] = down ? [top(s.row), top(s.row) + height] : [top(s.row) + height, top(s.row)]
      d += ` ${curve(x, y, cx, enter)} L${n(cx)} ${n(leave)}`
      ;[x, y] = [cx, leave]
    }
    const way = down ? 1 : -1
    return {
      id,
      d: `${d} ${curve(x, y, x2, y2 - way * HEAD)}`,
      tip: { x: n(x2), y: n(y2 - way * 2), turn: down ? 0 : 180 },
    }
  })
  return {
    width: total,
    height: 2 * PAD + rows * height + (rows - 1) * ROW_GAP,
    box: { width, height },
    boxes: [...places].map(([id, p]) => ({ id, left: centre(p.x) - width / 2, top: top(p.row) })),
    lines,
  }
}
