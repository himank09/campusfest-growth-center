import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (tests/e2e). They build the app and start it on port 3100 with the
// language model MOCKED (GEMINI_MOCK=1), so no Gemini key or quota is needed. They use the
// real Supabase database from .env.local and revert every change they make.
//   First time: npx playwright install chromium
//   Run:        npm run test:e2e
const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false, // tests share one database
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { GEMINI_MOCK: "1", APP_PASSWORD: "" },
  },
});
