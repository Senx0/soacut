import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4174/'
/** The built site in a real browser, on a laptop and on a phone. CHROME=/path/to/chrome uses a browser you already have. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: url,
    actionTimeout: 5_000,
    trace: 'retain-on-failure',
    ...(process.env.CHROME ? { launchOptions: { executablePath: process.env.CHROME } } : {}),
  },
  webServer: {
    command: 'npm run preview -w @soacut/web -- --port 4174 --strictPort --bypass-lock',
    url,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'laptop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 780 } } },
  ],
})
