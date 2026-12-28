import { searchKey, type Lang, type Messages } from '@soacut/core'
import { banner, bannerSize, shinePath } from './banner.ts'
import { brand, isOption, menu, type Row } from './draw.ts'
import { Paper, type Piece } from './look.ts'
import type { Settings } from './settings.ts'
import type { Key, Screen } from './terminal.ts'
import { texts, type Texts } from './texts.ts'

/** One page: what it says, then what the user can choose. */
export interface Page<T> {
  head: (paper: Paper) => string[]
  t?: Messages // needed when choices carry a status
  ask?: string
  rows: Row<T>[]
  start?: number | undefined // the choice that is marked first
  back?: string // the last choice, when it needs other words than "Back"
  search?: boolean // typing narrows the list
  top?: boolean // the first page: nothing to go back to
  shine?: boolean // the wordmark is on this page
  live?: { look: () => string; value: T } // the answer that comes by itself when a file changes
}
/** Thrown to leave the tool from any page. */
export const LEAVE = Symbol('leave')
const BACK = Symbol('back')

/** Shows a page, waits for the user, and gives back what they chose. The pages themselves are in home.ts. */
export class Asker {
  protected x: Texts
  /** Which choice the last page was left on. Going back there marks it again. */
  protected chosen = 0
  private lit = false // has the light passed over the wordmark?
  constructor(
    protected readonly screen: Screen,
    protected settings: Settings,
  ) {
    this.x = texts(this.lang)
  }
  protected set(settings: Settings): void {
    this.settings = settings
    this.x = texts(this.lang)
  }
  protected get lang(): Lang {
    return this.settings.lang ?? 'en'
  }
  /** What the terminal says about itself comes first, then what the user picked. */
  protected paper(): Paper {
    const { columns, depth, turns, letters } = this.screen
    return new Paper(columns, depth, this.settings.lang === 'ar', turns ?? this.settings.hold, letters)
  }

  private keysLine(paper: Paper, keys: [name: string, does: string][]): string {
    return paper.line(
      keys.flatMap(([name, does]): Piece[] => [
        [name, { fg: 'soft', bold: true }],
        [` ${does}    `, { fg: 'faint' }],
      ]),
    )
  }
  /** The line the user types on, with a word about it while it is empty. */
  private entry(paper: Paper, typed: string, hint: string): string {
    return paper.line([
      ['> ', { fg: 'holds', bold: true }],
      typed,
      ['▌', { fg: 'holds' }],
      [typed ? '' : ` ${hint}`, { fg: 'faint' }],
    ])
  }

  /** What to do with a text that arrived all at once, such as the path of a file that was dragged into the window. */
  protected dropped(_text: string): void {}

  /** Shows a page and waits for a choice. Undefined means back. */
  protected async pick<T>(page: Page<T>): Promise<T | undefined> {
    this.screen.watch(page.live?.look ?? null)
    try {
      return await this.choice(page)
    } finally {
      this.screen.watch(null)
    }
  }
  private async choice<T>(page: Page<T>): Promise<T | undefined> {
    const { screen } = this,
      rows: Row<T | typeof BACK>[] = [
        ...page.rows,
        ...(page.top ? [] : [{ value: BACK, label: page.back ?? this.x.back } as const]),
      ]
    let typed = '',
      chosen = page.start ?? 0,
      drawn = false
    for (;;) {
      const paper = this.paper(),
        { keys } = this.x,
        list = typed ? narrow(rows, typed) : rows,
        options = list.filter(isOption),
        found = !typed || options.some((o) => o.value !== BACK)
      chosen = Math.min(Math.max(0, chosen), options.length - 1)
      const head = page.head(paper),
        above = [
          ...(page.ask ? paper.text(page.ask, { bold: true }) : []),
          ...(page.search ? [this.entry(paper, typed, keys.type)] : []),
          ...(page.ask || page.search ? [paper.line()] : []),
          ...(found ? [] : [...paper.text(keys.none, { fg: 'doubt' }), paper.line()]),
        ],
        // A long list shows a part of itself, so the top of the page stays in view.
        choices = menu(paper, page.t ?? null, list, chosen, Math.max(6, screen.rows - head.length - above.length - 2)),
        tall = head.length + above.length + choices.length + 2 > screen.rows,
        hints: [string, string][] = [
          ...(options.length > 1 ? [['↑ ↓', keys.move] as [string, string]] : []),
          ['Enter', keys.choose],
          page.top ? ['Q', keys.quit] : ['Esc', keys.back],
        ],
        tail = [
          ...above,
          ...choices,
          paper.line(),
          ...(tall ? paper.text(keys.scroll, { fg: 'doubt' }) : []),
          this.keysLine(paper, hints),
        ]
      if (drawn) screen.update(tail, paper.line())
      else screen.show(head, tail, paper.line())
      drawn = true
      const key = (page.shine && !this.lit && !tall ? await this.light(paper) : null) ?? (await screen.key())
      if (key === 'resize') drawn = false
      else if (key === 'up') chosen = (chosen + options.length - 1) % options.length
      else if (key === 'down') chosen = (chosen + 1) % options.length
      else if (key === 'first') chosen = 0
      else if (key === 'last') chosen = options.length - 1
      else if (key === 'changed') {
        if (!page.live) continue
        this.chosen = chosen
        return page.live.value
      } else if (key === 'enter') {
        const { value } = options[chosen]!
        this.chosen = chosen
        return value === BACK ? undefined : (value as T)
      } else if (key === 'erase') typed = [...typed].slice(0, -1).join('')
      else if (key === 'back') {
        if (typed) typed = ''
        else if (!page.top) return undefined
      } else this.other(key, page.search ? (text) => ((typed += text), (chosen = 0)) : undefined)
    }
  }
  /** Ctrl+C leaves from everywhere. So does Q, also on an Arabic keyboard, except where letters are typed. */
  private other(key: Key | null, type?: (text: string) => void): void {
    if (key === 'stop') throw LEAVE
    if (typeof key !== 'object' || !key) return
    if ([...key.text].length > 1) this.dropped(key.text)
    if (type) type(key.text)
    else if (['q', 'Q', 'ض'].includes(key.text)) throw LEAVE
  }
  /** A line of text from the user. Undefined means back. */
  protected async type(
    head: (paper: Paper) => string[],
    { ask, enter, typed: before = '' }: { ask: string; enter: string; typed?: string },
  ): Promise<string | undefined> {
    let typed = before,
      drawn = false
    for (;;) {
      const paper = this.paper(),
        // A path is always written from the left. Its end is what the user is typing, so that is what stays in view.
        shown = typed && `\u2066${[...typed].slice(4 - paper.room).join('')}\u2069`,
        tail = [
          ...paper.text(ask, { bold: true }),
          paper.line(),
          this.entry(paper, shown, ''),
          paper.line(),
          this.keysLine(paper, [
            ['Enter', enter],
            ['Esc', this.x.keys.back],
          ]),
        ]
      if (drawn) this.screen.update(tail, paper.line())
      else this.screen.show(head(paper), tail, paper.line())
      drawn = true
      const key = await this.screen.key()
      if (key === 'resize') drawn = false
      else if (key === 'enter') return typed
      else if (key === 'back') return undefined
      else if (key === 'erase') typed = [...typed].slice(0, -1).join('')
      else this.other(key, (text) => (typed += text))
    }
  }

  protected wordmark(paper: Paper, shine?: number): string[] {
    const size = bannerSize(this.screen.columns, this.screen.rows)
    return size ? banner(size, paper.width, paper.depth, shine) : [paper.line(brand(paper), 'strip')]
  }
  /** Once, while the tool opens, a band of light passes over the word. Any key cuts it short. */
  private async light(paper: Paper): Promise<Key | null> {
    this.lit = true
    const size = bannerSize(this.screen.columns, this.screen.rows)
    if (!size || paper.depth < 8) return null
    let key: Key | null = null
    for (let at = -10; at < shinePath(size) && !key; at += 5) {
      this.screen.over(this.wordmark(paper, at))
      key = await this.screen.key(25)
    }
    this.screen.over(this.wordmark(paper))
    return key
  }
}

/** The options that hold every typed word. A title stays only above something. */
function narrow<T>(rows: Row<T>[], typed: string): Row<T>[] {
  const words = searchKey(typed).split(/\s+/).filter(Boolean),
    kept = rows.filter(
      (r) =>
        !isOption(r) ||
        (r.value as unknown) === BACK ||
        words.every((w) => searchKey([r.label, r.note ?? ''].flat().join(' ')).includes(w)),
    )
  return kept.filter((r, i) => {
    const next = kept[i + 1]
    return isOption(r) || (next !== undefined && isOption(next) && (next.value as unknown) !== BACK)
  })
}
