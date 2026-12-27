// Bundles the tool into one self-contained file and copies the built site next to it for `soacut ui`.
import { build } from 'esbuild'
import { cpSync, existsSync, rmSync } from 'node:fs'

rmSync('dist', { recursive: true, force: true })
await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/soacut.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // The Node build of the yaml package is CommonJS. Without createRequire the bundle crashes at start-up.
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);",
  },
})
if (existsSync('../web/dist')) cpSync('../web/dist', 'dist/web', { recursive: true })
