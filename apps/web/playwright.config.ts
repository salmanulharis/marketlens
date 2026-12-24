import { defineConfig } from '@playwright/test';

// Runs against the local Docker stack, which must already be running.
// Set BASE_URL to check another deployment.
export default defineConfig({
  testDir: 'tests',
  // The tests share one watchlist.
  workers: 1,
  // Hosted services can be slow to wake up.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  outputDir: '.playwright',
  use: { baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:3000', browserName: 'chromium' },
});
