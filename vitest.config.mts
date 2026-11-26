import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  // Lets tests import "@/lib/..." the same way the app does (paths from tsconfig.json).
  resolve: {
    tsconfigPaths: true,
    // "server-only" throws when imported outside Next's server runtime; tests are server-side too.
    alias: { "server-only": fileURLToPath(new URL("./tests/stubs/empty.ts", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    // Run every test as if the server were in UTC (like Vercel), so any
    // accidental reliance on the laptop's local IST clock shows up as a failure.
    env: { TZ: "UTC" },
    // Database tests share one Supabase project, so run files one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
