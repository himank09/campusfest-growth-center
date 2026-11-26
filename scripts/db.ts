// Shared helper for local scripts (migrate, seed) and database tests.
// Uses a direct Postgres connection (DATABASE_URL), which can run SQL migrations.
// The web app itself never uses DATABASE_URL: it talks to Supabase with supabase-js.
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function connect(): Promise<pg.Client> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add the Supabase *Session pooler* connection string to .env.local (see SETUP.md, step 3).",
    );
  }
  const client = new pg.Client({
    connectionString: url,
    // Supabase requires TLS. Its pooler certificate isn't in Node's default trust store.
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  return client;
}
