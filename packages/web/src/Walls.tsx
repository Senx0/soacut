import { useLayoutEffect, useRef, useState } from 'react'
import { say, type GuardResult, type Messages, type Model, type Status, type Step } from '@soacut/core'
import { roundedPath, type Point } from './line.ts'
import { useMedia } from './parts/ui.tsx'
import { useApp } from './store.tsx'
import './walls.css'

export interface WallsProps {
  model: Model
  t: Messages
  path: Step[]
  status: Status
  selected?: string | undefined
  /** Without it the walls are only a drawing. */
  onPick?: (guard: GuardResult) => void
}
interface Lines {
  solid: string
  dashed: string
  stop: Point | null
  width: number
  height: number
}

/**
 * The path as a drawing: every control is a wall, and the gap in it is the reason it does not count.
 * Text is plain HTML so Arabic wraps correctly. The line is an SVG on top, measured from where the gaps really are.
 */
export function Walls({ model, t, path, status, selected, onPick }: WallsProps) {
  const { s } = useApp(),
    box = useRef<HTMLDivElement>(null),
    paper = useMedia('print') // it has a width of its own, and no resize is reported when the page is printed
  const [lines, setLines] = useState<Lines>({ solid: '', dashed: '', stop: null, width: 0, height: 0 })
  const how = new Map(model.connections.map((c) => [c.id, say(c.how, t.lang)]))
  const implemented = new Set(model.controls.filter((c) => c.status === 'implemented').map((c) => c.id))
  const stopsAt = path.findIndex((s) => s.status === 'closed'),
    doubtAt = path.findIndex((s) => s.status === 'unproven')
  const reached = (i: number): Status =>
    stopsAt >= 0 && i >= stopsAt ? 'closed' : doubtAt >= 0 && i >= doubtAt ? 'unproven' : 'open'

  useLayoutEffect(() => {
    const root = box.current!
    const measure = () => {
      const base = root.getBoundingClientRect()
      const mid = (el: Element): { x: number; top: number; bottom: number; y: number } => {
        const r = el.getBoundingClientRect()
        return {
          x: r.left + r.width / 2 - base.left,
          top: r.top - base.top,
          bottom: r.bottom - base.top,
          y: r.top + r.height / 2 - base.top,
        }
      }
      const solid: Point[] = [],
        dashed: Point[] = []
      let doubt = false,
        stop: Point | null = null
      const add = (x: number, y: number) => (doubt ? dashed : solid).push([x, y])
      const entry = mid(root.querySelector('[data-entry]')!)
      add(entry.x, entry.bottom)
      for (const step of root.querySelectorAll('[data-step]')) {
        const gaps = [...step.querySelectorAll('[data-gap]')],
          node = mid(step.querySelector('[data-node]')!)
        let x = entry.x
        for (const gap of gaps) {
          const g = mid(gap)
          x = g.x
          if (!solid.length || Math.abs((doubt ? dashed : solid).at(-1)![0] - x) > 0.5)
            add(x, (doubt ? dashed : solid).at(-1)![1])
          if (gap.getAttribute('data-gap') === 'holds') {
            stop = [x, g.top]
            add(x, g.top)
            break
          }
          if (gap.getAttribute('data-gap') === 'unproven' && !doubt) {
            add(x, g.top)
            doubt = true
            dashed.push([x, g.top])
          }
        }
        if (stop) break
        add(x, node.y)
        if (step.hasAttribute('data-last')) add(node.x, node.y)
      }
      setLines({
        solid: roundedPath(solid, 16),
        dashed: roundedPath(dashed, 16),
        stop,
        width: base.width,
        height: base.height,
      })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(root)
    root.querySelectorAll('[data-gap]').forEach((g) => watch.observe(g))
    void document.fonts.ready.then(measure)
    return () => watch.disconnect()
  }, [path, t, paper])

  return (
    <div className="walls" ref={box} data-status={status}>
      <div className="walls-row" data-side="a">
        <span className="walls-entry" data-entry>
          {t.node(path[0]!.from)}
        </span>
      </div>
      {path.map((step, i) => {
        const last = i === path.length - 1,
          side = i % 2 ? 'b' : 'a'
        return (
          <section
            key={step.connection}
            className="walls-step"
            data-side={side}
            data-step
            data-last={last || undefined}
            data-reach={reached(i)}
            data-beyond={(stopsAt >= 0 && i > stopsAt) || undefined}
          >
            <p className="walls-row walls-how">
              <span>{how.get(step.connection)}</span>
            </p>
            {step.guards.map((g) => {
              const key = `${g.control}@${g.asset}`
              const wall = (
                <>
                  <span className="walls-long">
                    <b>{t.control(g.control)}</b> <bdi className="walls-id">{g.control}</bdi>
                    <i data-done={implemented.has(g.control) || undefined}>{t.soaClaim(g.control)}</i>
                  </span>
                  <span className="walls-gap" data-gap={g.level} />
                  <span className="walls-short" />
                </>
              )
              return (
                <div key={key} className="walls-guard" data-level={g.level}>
                  {onPick ? (
                    <button
                      type="button"
                      className="walls-row walls-wall"
                      aria-pressed={selected === key}
                      onClick={() => onPick(g)}
                    >
                      {wall}
                    </button>
                  ) : (
                    <p className="walls-row">{wall}</p>
                  )}
                  <p className="walls-row walls-why">
                    <span>{t.short(g)}</span>
                  </p>
                </div>
              )
            })}
            {!step.guards.length && (
              <div className="walls-row walls-none">
                <span className="walls-long">{s.results.noControl}</span>
                <span className="walls-gap" data-gap="fails" />
                <span className="walls-short" />
              </div>
            )}
            <p className={last ? 'walls-node walls-goal' : 'walls-node'}>
              <span data-node>{t.node(step.to)}</span>
            </p>
          </section>
        )
      })}
      <svg className="walls-line" width={lines.width} height={lines.height} aria-hidden="true">
        <path className="walls-solid" d={lines.solid} />
        <path className="walls-dashed" d={lines.dashed} />
        {lines.stop && <path className="walls-stop" d={`M${lines.stop[0] - 14} ${lines.stop[1] - 5}h28`} />}
      </svg>
    </div>
  )
}
