import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests', workers: 1,
  outputDir: '.playwright-results',
  use: { baseURL: 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
})
