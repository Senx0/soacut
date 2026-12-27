import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Status } from '@soacut/core'
import { useApp } from '../store.tsx'

/** A small wall: whole when closed, with the line passing through when it is not. */
export function Mark({ status }: { status: Status }) {
  return (
    <svg className="mark" data-status={status} viewBox="0 0 28 16" width="28" height="16" aria-hidden="true">
      <path className="mark-wall" d={status === 'closed' ? 'M0 3h28v10H0z' : 'M0 3h9v10H0zM19 3h9v10h-9z'} />
      {status !== 'closed' && <path className="mark-line" d="M14 0v16" />}
    </svg>
  )
}
export function StatusWord({ status, children }: { status: Status; children?: ReactNode }) {
  const { s } = useApp()
  return (
    <span className="status" data-status={status}>
      <Mark status={status} />
      {children ?? s.status[status]}
    </span>
  )
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = matchMedia(query)
      media.addEventListener('change', changed)
      return () => media.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
  )
}
/** On a phone the drawing is not next to the button that changes it, so bring it into view. */
export function showDrawing(): void {
  if (matchMedia('(min-width: 1000px)').matches) return
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  requestAnimationFrame(() =>
    document.getElementById('drawing')?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }),
  )
}

/** A button that opens a small box right below it. Escape and a press outside close it. */
export function Menu({
  label,
  look = 'menu-button',
  children,
}: {
  label: ReactNode
  look?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false),
    box = useRef<HTMLDivElement>(null),
    choices = useRef<HTMLDivElement>(null),
    id = useId()
  // The box starts where its button does. Where it would run past the end of the page, it moves back inside.
  useLayoutEffect(() => {
    if (!open) return
    const menu = choices.current!,
      at = menu.getBoundingClientRect(),
      column = menu.closest('.wrap')!.getBoundingClientRect()
    menu.style.translate = `${Math.max(column.left - at.left, 0) || Math.min(column.right - at.right, 0)}px`
    menu.scrollIntoView({ block: 'nearest' })
  }, [open])
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!box.current!.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      box.current!.querySelector('button')!.focus()
    }
    addEventListener('pointerdown', outside)
    addEventListener('keydown', escape)
    return () => {
      removeEventListener('pointerdown', outside)
      removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div className="menu" ref={box}>
      <button type="button" className={look} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && (
        <div className="menu-box" id={id} ref={choices}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

/** The one dialog of the site: slides up on a phone, sits at the side on a laptop. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { s } = useApp(),
    dialog = useRef<HTMLDialogElement>(null),
    opener = useRef(document.activeElement),
    id = useId()
  useEffect(() => {
    const from = opener.current
    if (!dialog.current!.open) dialog.current!.showModal()
    return () => {
      if (from instanceof HTMLElement || from instanceof SVGElement) from.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="sheet-body">
        <div className="sheet-top">
          <h2 id={id}>{title}</h2>
          <button type="button" className="close" aria-label={s.open.close} onClick={onClose}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M2 2l12 12M14 2L2 14" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

/** One code, file name, or date: stays on one line and keeps its left-to-right order inside Arabic text. */
export const Code = ({ children }: { children: ReactNode }) => <bdi className="code">{children}</bdi>

const CODES = /(\d{4}-\d{2}-\d{2}|\b(?:EX|EV|TRIAL|C|R)-\d+|\b[AX][.-][\w.]*\w|\w+\.yaml)/
/** A whole sentence. Every code and date in it gets the same care, or 2027-02-05 would read backwards in Arabic. */
export const Rich = ({ children }: { children: string }) =>
  children.split(CODES).map((part, i) => (i % 2 ? <Code key={i}>{part}</Code> : part))
