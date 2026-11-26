import { connection } from "next/server";
import { getDb } from "@/lib/db/server";

// GET /api/export/<table> → the current working table as CSV.
// Only whitelisted working/app tables; raw_* tables stay unexported (they never change).
const EXPORTABLE: Record<string, string> = {
  campaigns: "campaign_id",
  daily_marketing: "activity_id",
  people: "person_id",
  interactions: "interaction_id",
  registrations: "registration_id",
  registration_history: "history_id",
  checkins: "event_id",
  targets: "id",
  tasks: "id",
  assumptions: "key",
  change_log: "id",
};

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  // Quote when needed; neutralise spreadsheet formula injection (=, +, -, @ at the start of text).
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(_req: Request, ctx: RouteContext<"/api/export/[table]">) {
  await connection();
  const { table } = await ctx.params;
  const order = EXPORTABLE[table];
  if (!order) return new Response("Unknown table", { status: 404 });

  const db = getDb();
  const rows: Record<string, unknown>[] = [];
  // PostgREST returns at most 1,000 rows per request, so page through.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select("*").order(order).range(from, from + 999);
    if (error) return new Response(`Export failed: ${error.message}`, { status: 500 });
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n");
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${table}-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
}
