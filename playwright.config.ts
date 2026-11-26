import { defineConfig, devices } from "@playwright/test";

// End-to-end tests live in tests/e2e. They start the dev server automatically.
// Browsers are installed later (milestone 8) with: npx playwright install chromium
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
