import type { Fix, FixPlan } from '@soacut/core'
import { useSite } from '../store.tsx'
import { Rich, showDrawing } from './ui.tsx'

function Option({ fixes, label }: { fixes: Fix[]; label?: string }) {
  const { state, dispatch, s, d } = useSite()
  const on = fixes.every((f) => state.trial.fixes.some((x) => x.key === f.key))
  return (
    <li className="fix" data-on={on || undefined}>
      <div>
        {fixes.map((f) => (
          <p key={f.key}>
            <Rich>{d.t.fix(f)}</Rich>
          </p>
        ))}
      </div>
      <button
        type="button"
        className="button"
        aria-pressed={on}
        onClick={() => {
          dispatch({ type: 'toggleFixes', fixes })
          showDrawing()
        }}
      >
        {on ? s.results.undo : (label ?? s.results.tryIt)}
      </button>
    </li>
  )
}

/** One plan: the smallest set of changes, and the other sets of the same size. */
export function Plan({ plan, title, rule = true }: { plan: FixPlan; title?: string; rule?: boolean }) {
  const { s } = useSite(),
    shown = plan.size === 1 ? 3 : 1,
    rest = plan.options.slice(shown)
  const option = ({ fixes }: { fixes: Fix[] }) => (
    <Option key={fixes.map((f) => f.key).join()} fixes={fixes} label={s.results.tryAll(plan.size)} />
  )
  return (
    <div className="plan">
      {title && <h3>{title}</h3>}
      {rule && (
        <p className="plan-rule">
          {plan.size > 1
            ? s.results.together(plan.size)
            : plan.options.length > 1
              ? s.results.anyOne
              : s.results.onlyOne}
        </p>
      )}
      <ul>{plan.options.slice(0, shown).map(option)}</ul>
      {rest.length > 0 && (
        <details>
          <summary>{s.results.more(rest.length, plan.truncated)}</summary>
          <ul>{rest.map(option)}</ul>
        </details>
      )}
      {!plan.exact && <p className="small">{s.results.approximate}</p>}
    </div>
  )
}

const keys = (plan: FixPlan) =>
  plan.options
    .map((o) =>
      o.fixes
        .map((f) => f.key)
        .sort()
        .join('+'),
    )
    .sort()
    .join()

/** How to cut the path to the chosen target. Two parts only when removing the open path takes less than closing it fully. */
export function FixList({ open, all }: { open: FixPlan | null; all: FixPlan | null }) {
  const { s } = useSite()
  if (!all) return null
  const split = open && keys(open) !== keys(all)
  return (
    <>
      {split ? (
        <>
          <Plan plan={open} title={s.results.cutOpen} />
          <Plan plan={all} title={s.results.closeFully} />
        </>
      ) : (
        <Plan plan={all} />
      )}
      <p className="small">{s.results.assumes}</p>
    </>
  )
}
