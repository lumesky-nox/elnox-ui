import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5178',
    viewport: { width: 1440, height: 940 },
    launchOptions: process.env.ELNOX_TEST_CHROME ? { executablePath: process.env.ELNOX_TEST_CHROME } : undefined
  },
  webServer: {
    command: 'npm run dev -- --port 5178',
    url: 'http://127.0.0.1:5178',
    reuseExistingServer: false,
    env: { ELNOX_STUDIO_TEST_STORE: mkdtempSync(join(tmpdir(), 'elnox-ui-browser-')) }
  }
})
