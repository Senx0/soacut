import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
}
export interface ServeOptions {
  root: string
  port: number
  launch: boolean
  /** The user's own files. Without them the site shows the fictional company it was built with. */
  own?: { folder: string; files: () => Record<string, string> }
}
export interface Running {
  url: string
  close: () => void
}

/** Read-only local server. Listens on 127.0.0.1 and refuses any other Host header, so no outside site can read your files. */
export function serve({ root, port, launch, own }: ServeOptions): Promise<Running> {
  if (!existsSync(join(root, 'index.html'))) throw new Error('The website is not built. Run: npm run build')
  const server = createServer((req, res) => {
    const actual = (server.address() as { port: number }).port
    const send = (code: number, body: string | Buffer, type = 'text/plain') => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      res.end(req.method === 'HEAD' ? undefined : body)
    }
    if (![`127.0.0.1:${actual}`, `localhost:${actual}`].includes(req.headers.host ?? '')) return send(403, 'Forbidden')
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Method not allowed')
    let path: string
    try {
      path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
    } catch {
      return send(400, 'Bad request')
    }
    if (own && path === '/isms.json') {
      try {
        // _folder tells the site these are the user's own files. The loader ignores it.
        return send(200, JSON.stringify({ ...own.files(), _folder: own.folder }), TYPES['.json'])
      } catch (e) {
        return send(500, (e as Error).message) // the folder was moved, or an editor is halfway through saving
      }
    }
    // The fictional company the site was built with stays within reach as the example.
    const wanted = path === '/' ? 'index.html' : own && path === '/example.json' ? 'isms.json' : path,
      file = normalize(join(root, wanted))
    if (!file.startsWith(root + sep) || !existsSync(file) || !extname(file)) return send(404, 'Not found')
    send(200, readFileSync(file), TYPES[extname(file)] ?? 'application/octet-stream')
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => {
      const url = `http://localhost:${(server.address() as { port: number }).port}`
      if (launch) {
        const [cmd, args] =
          process.platform === 'darwin'
            ? (['open', [url]] as const)
            : process.platform === 'win32'
              ? (['cmd', ['/c', 'start', '', url]] as const)
              : (['xdg-open', [url]] as const)
        spawn(cmd, args, { stdio: 'ignore', detached: true })
          .on('error', () => {})
          .unref()
      }
      done({
        url,
        close: () => {
          server.close()
          server.closeAllConnections()
        },
      })
    })
  })
}
