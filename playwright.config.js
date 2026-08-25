import { defineConfig } from '@playwright/test'

const DEV_PORT = 5173

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${DEV_PORT}`,
  },
  webServer: {
    command: `npm run dev -- --port ${DEV_PORT} --strictPort`,
    port: DEV_PORT,
    reuseExistingServer: !process.env.CI,
  },
})
