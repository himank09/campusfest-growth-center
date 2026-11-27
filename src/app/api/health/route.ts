import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

// GET /api/health → which settings are present (yes/no only, never values) and whether
// the database answers. Safe to share; useful when a deployment says "not connected".
export async function GET() {
  await connection();
  const env = (k: string) => {
    const v = process.env[k];
    return v === undefined ? "missing" : v.trim() === "" ? "empty" : v !== v.trim() ? "set (has spaces at the ends)" : "set";
  };
  const report: Record<string, unknown> = {
    NEXT_PUBLIC_SUPABASE_URL: env("NEXT_PUBLIC_SUPABASE_URL"),
    SUPABASE_SERVICE_ROLE_KEY: env("SUPABASE_SERVICE_ROLE_KEY"),
    GEMINI_API_KEY: env("GEMINI_API_KEY"),
    GEMINI_MODEL: env("GEMINI_MODEL"),
    GEMINI_FALLBACK_MODELS: env("GEMINI_FALLBACK_MODELS"),
    url_looks_right: /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test((process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim()),
    key_kind: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().startsWith("sb_secret_")
      ? "secret key (sb_secret_)"
      : (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().startsWith("eyJ")
        ? "legacy JWT"
        : "unknown",
  };
  try {
    const db = createClient((process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim(), (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(), {
      auth: { persistSession: false },
    });
    const { count, error } = await db.from("campaigns").select("campaign_id", { count: "exact", head: true });
    report.database = error ? `error: ${error.message}` : `ok (${count} campaigns)`;
  } catch (e) {
    report.database = `error: ${e instanceof Error ? e.message : String(e)}`;
  }
  return Response.json(report, { headers: { "cache-control": "no-store" } });
}
