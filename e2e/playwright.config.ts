import { defineConfig } from '@playwright/test'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..'), port = Number(process.env.E2E_PORT ?? 3210)
const data = resolve(tmpdir(), `apronknock-e2e-${process.pid}.db`)
process.env.E2E_DB ??= data
/** Runs against the built website, so run `npm run build:web` first. */
export default defineConfig({
  testDir: '.', timeout: 60_000, workers: 1, outputDir: '../test-results',
  use: { baseURL: `http://localhost:${port}`, timezoneId: 'America/New_York', locale: 'en-US', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run seed && npm run server', cwd: root, url: `http://localhost:${port}/api/health`, timeout: 20_000,
    env: { PORT: String(port), DATABASE: process.env.E2E_DB, WEATHER: 'off', SIGN_IN_LIMIT: '1000' },
  },
})
