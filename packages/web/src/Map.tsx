import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Analysis, Messages, Model, Status, Step } from '@soacut/core'
import { drawMap, layoutMap } from './layout.ts'
import { useSite } from './store.tsx'
import './map.css'

export interface MapProps {
  model: Model
  t: Messages
  analysis: Analysis
  start: string[]
  showClosed: boolean
  onPick: (id: string) => void
}

type Flow = Status | 'idle'
/** How a connection is drawn. idle: weak, but nobody reaches its start today, so it is not drawn as a path. */
function flowOf(step: Step, analysis: Analysis, start: string[]): Flow {
  if (step.status === 'closed') return 'closed'
  // An entry point has no status of its own. When the attack starts elsewhere, nobody is standing there.
  const source = start.includes(step.from) ? 'open' : (analysis.reach[step.from] ?? 'closed')
  return source === 'closed' ? 'idle' : source === 'unproven' ? 'unproven' : step.status
}
const FLOWS: Flow[] = ['closed', 'idle', 'unproven', 'open'] // drawn in this order, so the open path is on top

/** Map of assets and connections. Boxes are real buttons: they work with the keyboard and never trap a scrolling finger. */
export function AssetMap({ model, t, analysis, start, showClosed, onPick }: MapProps) {
  const { s } = useSite(),
    box = useRef<HTMLDivElement>(null),
    [room, setRoom] = useState(0),
    [active, setActive] = useState<string | null>(null)
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => setRoom(box.current!.clientWidth))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])

  const { ids, edges, layout, targets } = useMemo(() => {
    const edges = analysis.steps
      .map((s) => ({ id: s.connection, from: s.from, to: s.to, flow: flowOf(s, analysis, start) }))
      .filter((e) => showClosed || e.flow === 'open' || e.flow === 'unproven')
      .map((e) => ({ ...e, weight: { open: 4, unproven: 3, idle: 1, closed: 1 }[e.flow] }))
      .sort((a, b) => FLOWS.indexOf(a.flow) - FLOWS.indexOf(b.flow))
    const used = new Set([...start, ...edges.flatMap((e) => [e.from, e.to])])
    const ids = [
      ...model.org.entry_points.filter((e) => used.has(e.id)),
      ...model.assets.filter((a) => showClosed || used.has(a.id)),
    ].map((x) => x.id)
    return {
      ids,
      edges,
      layout: layoutMap(ids, edges, start),
      targets: new Set(model.assets.filter((a) => a.crown_jewel).map((a) => a.id)),
    }
  }, [model, analysis, start, showClosed])
  const drawing = useMemo(() => (room ? drawMap(layout, edges, room, targets) : null), [layout, edges, room, targets])

  // A map wider than the screen opens on the start, not on its edge.
  const wide = drawing && drawing.width > room
  useLayoutEffect(() => {
    if (!wide || !drawing) return
    const first = drawing.boxes.find((b) => b.id === start[0])!
    box.current!.scrollLeft = first.left + drawing.box.width / 2 - room / 2
  }, [wide, drawing, start, room])

  const place = new Map(drawing?.boxes.map((b) => [b.id, b])),
    flows = new Map(edges.map((e) => [e.id, e]))
  return (
    <>
      {wide && <p className="map-hint">{s.map.wide}</p>}
      <div className="map" ref={box} dir="ltr" role="group" aria-label={s.map.drawing}>
        {drawing && (
          <div
            className="map-sheet"
            style={{ width: drawing.width, height: drawing.height, '--map-width': drawing.width } as CSSProperties}
          >
            <svg width={drawing.width} height={drawing.height} aria-hidden="true">
              {drawing.lines.map(({ id, d, tip }) => {
                const { from, to, flow } = flows.get(id)!
                return (
                  <g key={id} data-flow={flow} data-faded={(active && active !== from && active !== to) || undefined}>
                    <path className="map-under" d={d} />
                    <path className="map-line" d={d} />
                    <path
                      className="map-tip"
                      transform={`translate(${tip.x} ${tip.y}) rotate(${tip.turn})`}
                      d={flow === 'closed' ? 'M0 -10V-3M-8 -3H8' : 'M-7 -11H7L0 1Z'}
                    />
                  </g>
                )
              })}
            </svg>
            {ids.map((id) => {
              const { left, top } = place.get(id)!,
                reach = analysis.reach[id],
                isStart = start.includes(id)
              return (
                <button
                  key={id}
                  type="button"
                  className="map-node"
                  data-reach={isStart ? undefined : reach}
                  data-start={isStart || undefined}
                  data-target={targets.has(id) || undefined}
                  style={{ left, top, ...drawing.box }}
                  title={t.node(id)}
                  onClick={() => onPick(id)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(id)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive(id)}
                  onBlur={() => setActive(null)}
                >
                  <span dir={t.lang === 'ar' ? 'rtl' : 'ltr'}>{t.node(id)}</span>
                  {!isStart && reach && <span className="unseen">{t.status(reach)}</span>}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
