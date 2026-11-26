// npm run seed
// 1. Reads data/Attendee_Dataset.xlsx (datetimes converted from IST wall-clock, see src/lib/ingest/excel.ts).
// 2. Replaces the raw_* tables with an exact copy of every sheet, duplicates included.
// 3. Calls fn_reset_working_data(), which builds the deduplicated working tables.
// 4. Prints raw vs working row counts so you can compare them with the expected values.
// Everything runs in one transaction: if anything fails, the database is left unchanged.
import { join } from "node:path";
import type pg from "pg";
import { readWorkbook, type SheetKey, type Workbook } from "../src/lib/ingest/excel";
import { connect } from "./db";

// Columns of each raw table, in the order they are inserted (must match 0001_schema.sql).
const RAW_COLUMNS: Record<SheetKey, string[]> = {
  readme: ["topic", "description"],
  field_guide: ["source_table", "field", "data_type", "meaning"],
  event: ["event_name", "history_start", "history_end", "event_starts_at", "event_ends_at", "timezone", "currency", "fictional"],
  targets: ["effective_at", "identified_external_people_goal", "registration_goal", "unique_external_visitors_goal", "marketing_budget_inr", "target_version"],
  campaigns: ["campaign_name", "channel", "target_audience", "objective", "owner_name", "created_at", "planned_start_at", "planned_end_at", "campaign_id", "owner_id"],
  daily_marketing: ["campaign_name", "owner_name", "activity_date", "impressions", "clicks", "reported_reach", "landing_page_sessions", "registration_starts", "marketing_spend_inr", "platform", "activity_id", "campaign_id", "owner_id"],
  people: ["person_name", "person_type", "first_seen_at", "first_touch_source", "first_campaign_name", "owner_name", "person_id", "first_campaign_id", "owner_id"],
  interactions: ["person_name", "campaign_name", "owner_name", "occurred_at", "event_type", "detail", "interaction_id", "person_id", "campaign_id", "owner_id"],
  registrations: ["person_name", "campaign_name", "owner_name", "registered_at", "registration_id", "person_id", "campaign_id", "owner_id"],
  registration_history: ["person_name", "campaign_name", "owner_name", "effective_at", "status", "history_id", "registration_id", "person_id", "campaign_id", "owner_id"],
  checkins: ["person_name", "campaign_name", "owner_name", "occurred_at", "result", "verification", "source", "event_id", "person_id", "registration_id", "campaign_id", "owner_id"],
};

const BATCH = 500;

async function loadRaw(db: pg.Client, wb: Workbook) {
  for (const key of Object.keys(RAW_COLUMNS) as SheetKey[]) {
    const table = `raw_${key}`;
    const columns = ["_row_number", ...RAW_COLUMNS[key]];
    const rows = wb[key];

    // Fail loudly if the spreadsheet gained or lost a column.
    const sheetCols = new Set(rows.flatMap((r) => Object.keys(r)));
    const missing = RAW_COLUMNS[key].filter((c) => !sheetCols.has(c));
    if (missing.length) throw new Error(`Sheet for ${table} is missing columns: ${missing.join(", ")}`);

    await db.query(`delete from ${table}`);
    for (let i = 0; i < rows.length; i += BATCH) {
      const chunk = rows.slice(i, i + BATCH);
      const params: unknown[] = [];
      const tuples = chunk.map((row) => {
        const placeholders = columns.map((c) => {
          params.push(row[c] ?? null);
          return `$${params.length}`;
        });
        return `(${placeholders.join(",")})`;
      });
      await db.query(`insert into ${table} (${columns.join(",")}) values ${tuples.join(",")}`, params);
    }
  }
}

async function main() {
  const file = join(process.cwd(), "data", "Attendee_Dataset.xlsx");
  console.log(`Reading ${file} ...`);
  const wb = await readWorkbook(file);

  const db = await connect();
  try {
    await db.query("begin");
    console.log("Loading raw tables (exact copy, duplicates included) ...");
    await loadRaw(db, wb);
    console.log("Building working tables (deduplicated) ...");
    // Seeding is a full rebuild, so existing tasks are kept (p_keep_tasks = true).
    await db.query("select fn_reset_working_data(true, 'seed script')");
    await db.query("commit");
  } catch (err) {
    await db.query("rollback");
    throw err;
  }

  const { rows } = await db.query("select fn_data_overview() as o");
  const overview = rows[0].o;
  console.log("\nTable                    raw    working");
  for (const t of overview.tables) {
    console.log(`${t.table.padEnd(22)} ${String(t.raw).padStart(6)} ${String(t.working).padStart(9)}`);
  }
  console.log("\nPeople by type:", overview.people_by_type);
  console.log("Expected (golden): daily_marketing 483→481, registration_history 5911→5907, checkins 3390→3370; external 3625.");
  await db.end();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
