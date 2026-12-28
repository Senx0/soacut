import type { Depth, Letters } from './look.ts'

/** What the user did. A letter, a digit, or a pasted text comes as { text }, and changed says that a watched file did. */
export type Key =
  'up' | 'down' | 'enter' | 'back' | 'erase' | 'first' | 'last' | 'stop' | 'resize' | 'changed' | { text: string }

/** The window as the pages see it, so the tests can stand in for a real one. */
export interface Screen {
  readonly columns: number
  readonly rows: number
  readonly depth: Depth
  /** Whether it turns Arabic around by itself, or null when it does not say. */
  readonly turns: boolean | null
  /** What it gets for Arabic. */
  readonly letters: Letters
  /** Draws a page from the top of the window. The tail is the part that changes while the user moves. */
  show(head: string[], tail: string[], blank: string): void
  /** Draws the tail again in its place. */
  update(tail: string[], blank: string): void
  /** Draws over the first lines of a page that fits the window. */
  over(lines: string[]): void
  /** Waits for the next key. With a time limit it gives up and returns null. */
  key(limit?: number): Promise<Key | null>
  /** Sends the key "changed" whenever this gives another answer, until it is told to watch nothing. */
  watch(look: (() => string) | null): void
}

const NAMES: Record<string, Key> = {
  '\x1b[A': 'up',
  '\x1bOA': 'up',
  '\x1b[Z': 'up', // Shift+Tab
  '\x1b[B': 'down',
  '\x1bOB': 'down',
  '\t': 'down',
  '\r': 'enter',
  '\n': 'enter',
  '\x1b': 'back',
  '\x7f': 'erase',
  '\b': 'erase',
  '\x1b[H': 'first',
  '\x1b[1~': 'first',
  '\x1b[5~': 'first',
  '\x1b[F': 'last',
  '\x1b[4~': 'last',
  '\x1b[6~': 'last',
  '\x03': 'stop', // Ctrl+C
  '\x04': 'stop', // Ctrl+D
}
/** Turns what the terminal sends into keys. Keys it does not know are ignored. */
export function readKeys(data: string): Key[] {
  const parts = data.match(/\x1b(?:\[[0-9;?]*[ -/]*[@-~]|O[A-Za-z])?|[\x00-\x1a\x7f]|[^\x00-\x1b\x7f]+/g) ?? []
  return parts.flatMap((x): Key[] => {
    const name = NAMES[x]
    return name ? [name] : /[\x00-\x1b]/.test(x) ? [] : [{ text: x }]
  })
}

/** Is there a person at a window that can draw? Not in a pipe, a log, or a build server. */
export const interactive = (): boolean =>
  Boolean(process.stdin.isTTY && process.stdout.isTTY) && process.env.TERM !== 'dumb' && !process.env.CI

/**
 * Does this terminal turn Arabic around by itself? Some say who they are, and for the rest the user picks the line that
 * reads right. Terminals built on VTE do, but they stop when asked, which the window below does.
 */
export function turnsArabic(env: NodeJS.ProcessEnv = process.env): boolean | null {
  if (env.TMUX || env.STY) return null // one terminal inside another
  if (env.KONSOLE_VERSION) return true
  const known = ['VTE_VERSION', 'WT_SESSION', 'KITTY_WINDOW_ID', 'ALACRITTY_WINDOW_ID', 'XTERM_VERSION'],
    plain = known.some((k) => env[k]) || ['vscode', 'WezTerm'].includes(env.TERM_PROGRAM ?? '')
  return plain || process.platform === 'win32' ? false : null
}
/**
 * The two windows of Windows join typed letters by themselves. Programs with a terminal of their own say who they are,
 * and many of those treat letters of one colour as one text and turn it around, so there each letter gets its own.
 * In doubt on Windows it is one of the two, because the older one draws boxes for signs.
 */
export function lettersFor(env: NodeJS.ProcessEnv = process.env, system: string = process.platform): Letters {
  if (['TERM_PROGRAM', 'TERMINAL_EMULATOR', 'ALACRITTY_WINDOW_ID'].some((k) => env[k])) return 'apart'
  return system === 'win32' || env.WT_SESSION ? 'typed' : 'signs'
}

/**
 * The real window. Pages are drawn over each other from the top, so the history keeps only what was there before
 * and the start of a page that is taller than the window.
 */
export class Terminal implements Screen {
  private readonly keys: Key[] = []
  private waiting: ((key: Key) => void) | null = null
  private tail = 0
  private fresh = true
  private watching: ReturnType<typeof setInterval> | undefined
  /** Letters wait for a moment, because a file that is dragged into the window arrives as typing, often in pieces. */
  private typed = ''
  private pause: ReturnType<typeof setTimeout> | undefined
  private readonly onData = (data: string) => {
    for (const key of readKeys(data)) {
      if (typeof key === 'object') {
        this.typed += key.text
        continue
      }
      // The line break at the end of a pasted line is a part of it, not an answer to the next page.
      const pasted = [...this.typed].length > 1
      this.settle()
      if (!pasted || key !== 'enter') this.push(key)
    }
    clearTimeout(this.pause)
    if (this.typed) this.pause = setTimeout(() => this.settle(), 40)
  }
  private settle(): void {
    if (this.typed) this.push({ text: this.typed })
    this.typed = ''
  }
  private readonly onResize = () => {
    this.fresh = true
    this.push('resize')
  }
  private readonly onEnd = () => this.push('stop')

  constructor() {
    process.stdin.setRawMode(true)
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', this.onData)
    process.stdin.on('end', this.onEnd)
    process.stdin.resume()
    process.stdout.on('resize', this.onResize)
    process.on('exit', this.restore)
    // Push what is on the window into its history, hide the cursor, and ask terminals that turn Arabic around not to.
    process.stdout.write('\n'.repeat(this.rows) + '\x1b[?25l\x1b[8l')
  }
  get columns(): number {
    return process.stdout.columns || 80
  }
  get rows(): number {
    return process.stdout.rows || 24
  }
  get depth(): Depth {
    return process.stdout.getColorDepth() as Depth
  }
  readonly turns = turnsArabic()
  readonly letters = lettersFor()
  private push(key: Key): void {
    if (this.waiting) {
      const give = this.waiting
      this.waiting = null
      give(key)
    } else if (key !== 'resize' || this.keys.at(-1) !== 'resize') this.keys.push(key)
  }
  key(limit?: number): Promise<Key | null> {
    const next = this.keys.shift()
    if (next) return Promise.resolve(next)
    return new Promise((done) => {
      const timer =
        limit === undefined
          ? undefined
          : setTimeout(() => {
              this.waiting = null
              done(null)
            }, limit)
      this.waiting = (key) => {
        clearTimeout(timer)
        done(key)
      }
    })
  }
  watch(look: (() => string) | null): void {
    clearInterval(this.watching)
    if (!look) return
    let settled = look(),
      last = settled
    this.watching = setInterval(() => {
      const now = look()
      // Programs save in steps. It counts once two looks in a row see the same.
      if (now !== settled && now === last) {
        settled = now
        this.push('changed')
      }
      last = now
    }, 400)
  }
  show(head: string[], tail: string[], blank: string): void {
    const empty = Math.max(0, this.rows - head.length - tail.length)
    this.tail = tail.length + empty
    const start = this.fresh ? '\x1b[2J\x1b[H' : '\x1b[H'
    this.fresh = false
    process.stdout.write(start + [...head, ...tail, ...Array<string>(empty).fill(blank)].join('\r\n'))
  }
  update(tail: string[], blank: string): void {
    const lines = [...tail, ...Array<string>(Math.max(0, this.tail - tail.length)).fill(blank)]
    this.tail = lines.length
    process.stdout.write(`\r${lines.length > 1 ? `\x1b[${lines.length - 1}A` : ''}${lines.join('\r\n')}`)
  }
  over(lines: string[]): void {
    process.stdout.write(`\x1b7\x1b[H${lines.join('\r\n')}\x1b8`)
  }
  private readonly restore = () => {
    process.stdout.write('\x1b[0m\x1b[?25h\x1b[8h')
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
  }
  /** Gives the window back. The last page stays, and the prompt comes under it. */
  close(): void {
    process.off('exit', this.restore)
    process.stdin.off('data', this.onData)
    process.stdin.off('end', this.onEnd)
    process.stdout.off('resize', this.onResize)
    this.watch(null)
    process.stdin.pause()
    this.restore()
    process.stdout.write('\r\n')
  }
}
