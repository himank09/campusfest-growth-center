import { defineConfig } from "vitest/config";

export default defineConfig({
  // Lets tests import "@/lib/..." the same way the app does (paths from tsconfig.json).
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    // Run every test as if the server were in UTC (like Vercel), so any
    // accidental reliance on the laptop's local IST clock shows up as a failure.
    env: { TZ: "UTC" },
  },
});
