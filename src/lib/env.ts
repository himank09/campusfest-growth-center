import "server-only";
import { z } from "zod";

// Reads and validates environment variables on the server.
// "server-only" makes the build fail if a browser component ever imports this,
// which is how we guarantee the service role key and Gemini key never reach the client.

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default(""),
  GEMINI_FALLBACK_MODELS: z.string().optional().default(""),
  APP_PASSWORD: z.string().optional().default(""),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | null = null;

/** True when the Supabase variables are present, so pages can show a setup hint instead of crashing. */
export function isDbConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/** Throws a readable error listing every missing or invalid variable. */
export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(
      `Missing or invalid environment variables:\n${problems}\n` +
        `Copy .env.example to .env.local and fill it in (see SETUP.md).`,
    );
  }
  cached = parsed.data;
  return cached;
}
