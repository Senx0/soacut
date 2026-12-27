export type Point = readonly [x: number, y: number]

/** An SVG path with rounded corners through points joined by horizontal or vertical runs. */
export function roundedPath(points: Point[], radius: number): string {
  const p = points.filter((a, i) => i === 0 || a[0] !== points[i - 1]![0] || a[1] !== points[i - 1]![1])
  if (p.length < 2) return ''
  const n = (v: number) => Math.round(v * 10) / 10
  let d = `M${n(p[0]![0])} ${n(p[0]![1])}`
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1]!,
      [bx, by] = p[i]!,
      [cx, cy] = p[i + 1]!
    const before = Math.hypot(bx - ax, by - ay),
      after = Math.hypot(cx - bx, cy - by),
      r = Math.min(radius, before / 2, after / 2)
    d += ` L${n(bx - ((bx - ax) / before) * r)} ${n(by - ((by - ay) / before) * r)} Q${n(bx)} ${n(by)} ${n(bx + ((cx - bx) / after) * r)} ${n(by + ((cy - by) / after) * r)}`
  }
  const [ex, ey] = p[p.length - 1]!
  return `${d} L${n(ex)} ${n(ey)}`
}
