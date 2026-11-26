import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";

// One Supabase client for the whole server, using the service role key.
// It bypasses row-level security, so it must only ever run on the server
// (route handlers, server actions, server components). "server-only" enforces that.

let client: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  if (client) return client;
  const env = getServerEnv();
  client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
