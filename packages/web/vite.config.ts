import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { FILES } from '../core/src/load.ts'

const SAMPLE = new URL('../../examples/baydar/', import.meta.url)
const sample = () =>
  JSON.stringify(
    Object.fromEntries(FILES.map((f) => [`${f}.yaml`, readFileSync(new URL(`${f}.yaml`, SAMPLE), 'utf8')])),
  )

/** The site always reads isms.json: the fictional company when published, the user's own files under `soacut ui`. */
const ismsJson: Plugin = {
  name: 'isms-json',
  configureServer(server) {
    server.middlewares.use('/isms.json', (_req, res) => {
      res.setHeader('content-type', 'application/json')
      res.end(sample())
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'isms.json', source: sample() })
  },
}
/** Built version only: a policy that stops the site from sending anything anywhere. */
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">`,
    ),
}
export default defineConfig({
  base: './',
  plugins: [react(), ismsJson, csp],
  // The licences of the libraries inside the site travel with it.
  build: { target: 'es2022', license: { fileName: 'licenses.md' } },
})
