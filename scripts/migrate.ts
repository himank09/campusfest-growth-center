// npm run db:migrate
// Applies every supabase/migrations/*.sql file that hasn't been applied yet, in name order,
// each inside a transaction. Applied files are recorded in the _migrations table.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "./db";

async function main() {
  const dir = join(process.cwd(), "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const db = await connect();
  try {
    await db.query(
      "create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    await db.query("alter table _migrations enable row level security");
    const done = new Set((await db.query("select name from _migrations")).rows.map((r) => r.name as string));

    let applied = 0;
    for (const file of files) {
      if (done.has(file)) continue;
      process.stdout.write(`Applying ${file} ... `);
      const sql = readFileSync(join(dir, file), "utf8");
      try {
        await db.query("begin");
        await db.query(sql);
        await db.query("insert into _migrations (name) values ($1)", [file]);
        await db.query("commit");
        console.log("ok");
        applied++;
      } catch (err) {
        await db.query("rollback");
        console.log("FAILED");
        throw err;
      }
    }
    console.log(applied ? `${applied} migration(s) applied.` : "Database is up to date.");
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
