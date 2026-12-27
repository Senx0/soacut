import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts'],
    testTimeout: 20_000, // only for a test that hangs: a busy computer takes much longer than usual
  },
})
