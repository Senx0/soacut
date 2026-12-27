// Runs before npm start: checks the version of Node, and builds SOACUT the first time.
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(
    `SOACUT needs Node 22.12 or newer, and this is ${process.versions.node}. Get it from https://nodejs.org`,
  )
  process.exit(1)
}
if (!existsSync('packages/cli/dist/soacut.mjs')) execSync('npm run build', { stdio: 'inherit' })
