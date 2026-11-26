// Golden checks against the seeded Supabase database.
// Skipped automatically when DATABASE_URL isn't set (e.g. in CI).
// Run `npm run seed` first.
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, hasDatabaseUrl } from "../../scripts/db";

describe.skipIf(!hasDatabaseUrl())("seeded database (golden)", () => {
  let db: pg.Client;
  const one = async (sql: string) => (await db.query(sql)).rows[0];

  beforeAll(async () => {
    db = await connect();
  }, 30_000);
  afterAll(async () => {
    await db?.end();
  });

  it("raw tables keep every row, duplicates included", async () => {
    const r = await one(`select
      (select count(*)::int from raw_daily_marketing) dm,
      (select count(*)::int from raw_registration_history) rh,
      (select count(*)::int from raw_checkins) ci,
      (select count(*)::int from raw_people) p`);
    expect(r).toEqual({ dm: 483, rh: 5911, ci: 3390, p: 3685 });
  });

  it("working tables are deduplicated by ID", async () => {
    const r = await one(`select
      (select count(*)::int from daily_marketing) dm,
      (select count(*)::int from registration_history) rh,
      (select count(*)::int from checkins) ci,
      (select count(*)::int from people) p,
      (select count(*)::int from interactions) i,
      (select count(*)::int from registrations) reg,
      (select count(*)::int from campaigns) c,
      (select count(*)::int from targets) t`);
    expect(r).toEqual({ dm: 481, rh: 5907, ci: 3370, p: 3685, i: 11650, reg: 2840, c: 7, t: 2 });
  });

  it("duplicate report: rows ignored per table, no conflicting copies", async () => {
    const { rows } = await db.query(
      "select table_name, duplicate_rows_ignored, conflicting_ids from v_duplicate_report order by table_name",
    );
    const byTable = Object.fromEntries(rows.map((r) => [r.table_name, r.duplicate_rows_ignored]));
    expect(byTable).toMatchObject({
      daily_marketing: 2,
      registration_history: 4,
      checkins: 20,
      people: 0,
      interactions: 0,
      registrations: 0,
    });
    expect(rows.every((r) => r.conflicting_ids === 0)).toBe(true);
  });

  it("people by type: external 3,625 · internal 40 · staff 10 · test 10", async () => {
    const { rows } = await db.query("select person_type, count(*)::int n from people group by 1");
    expect(Object.fromEntries(rows.map((r) => [r.person_type, r.n]))).toEqual({
      external: 3625,
      internal: 40,
      staff: 10,
      test: 10,
    });
  });

  it("team members come from the data: T03–T06", async () => {
    const { rows } = await db.query("select owner_id, name from team_members where origin = 'seed' order by 1");
    expect(rows).toEqual([
      { owner_id: "T03", name: "Meera Iyer" },
      { owner_id: "T04", name: "Arjun Verma" },
      { owner_id: "T05", name: "Nisha Rao" },
      { owner_id: "T06", name: "Dev Malhotra" },
    ]);
  });

  it("a 23:30 IST check-in is stored as the right instant and falls on its IST day", async () => {
    const r = await one(`select
      ('2025-04-12T23:30:00+05:30'::timestamptz at time zone 'Asia/Kolkata')::date::text d,
      (select count(*)::int from checkins
        where (occurred_at at time zone 'Asia/Kolkata')::date not in ('2025-04-12', '2025-04-13')) off_days`);
    expect(r.d).toBe("2025-04-12");
    expect(r.off_days).toBe(0); // every check-in is on one of the two event days, in IST
  });

  it("vendor credits are kept as negative spend (4 credit rows)", async () => {
    const { rows } = await db.query(
      "select campaign_id, activity_date::text d, marketing_spend_inr::int s from daily_marketing where marketing_spend_inr < 0 order by d, campaign_id",
    );
    expect(rows).toEqual([
      { campaign_id: "C01", d: "2025-04-10", s: -1000 },
      { campaign_id: "C02", d: "2025-04-10", s: -3000 },
      { campaign_id: "C03", d: "2025-04-16", s: -2000 },
      { campaign_id: "C05", d: "2025-04-18", s: -500 },
    ]);
  });
});
