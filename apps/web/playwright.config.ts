import { defineConfig } from '@playwright/test';

// Runs against the local stack, which must already be running (docker compose up).
export default defineConfig({
  testDir: 'tests',
  // The tests share one watchlist.
  workers: 1,
  outputDir: '.playwright',
  use: { baseURL: 'http://127.0.0.1:3000', browserName: 'chromium' },
});
