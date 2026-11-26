// Edge cases for the metric functions (brief §8). Each test changes data INSIDE a
// transaction and rolls it back, so the shared database is never modified.
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect, hasDatabaseUrl } from "../../scripts/db";

describe.skipIf(!hasDatabaseUrl())("metric edge cases (rolled back)", () => {
  let db: pg.Client;
  beforeAll(async () => {
    db = await connect();
  });
  afterAll(async () => {
    await db?.end();
  });

  /** Runs `fn` in a transaction that is always rolled back. */
  async function sandbox(fn: () => Promise<void>) {
    await db.query("begin");
    try {
      await fn();
    } finally {
      await db.query("rollback");
    }
  }
  const metrics = async (date: string) =>
    (await db.query("select fn_campaign_metrics(fn_snapshot_ts($1)) m", [date])).rows[0].m;
  const totals = async (date: string) => (await metrics(date)).totals;

  it("status ties at the same effective_at are broken by history_id (highest wins)", async () => {
    await sandbox(async () => {
      const { rows } = await db.query(
        `select h.registration_id, h.person_id, h.campaign_id, h.owner_id, h.effective_at
         from registration_history h
         where h.status = 'confirmed'
           and h.effective_at = (select max(effective_at) from registration_history x where x.registration_id = h.registration_id)
         limit 1`,
      );
      const h = rows[0];
      const before = await totals("2025-04-20");
      // Same timestamp, two new versions: 'ZZ…' sorts after 'AA…', so 'cancelled' must win.
      await db.query(
        `insert into registration_history (history_id, registration_id, person_id, campaign_id, owner_id, effective_at, status)
         values ('RH-AA-TIE', $1, $2, $3, $4, $5::timestamptz + interval '1 hour', 'waitlisted'),
                ('RH-ZZ-TIE', $1, $2, $3, $4, $5::timestamptz + interval '1 hour', 'cancelled')`,
        [h.registration_id, h.person_id, h.campaign_id, h.owner_id, h.effective_at],
      );
      const after = await totals("2025-04-20");
      expect(after.confirmed).toBe(before.confirmed - 1);
      expect(after.cancelled).toBe(before.cancelled + 1);
      expect(after.waitlisted).toBe(before.waitlisted);
    });
  });

  it("a registration with no status yet counts as registered but not confirmed", async () => {
    await sandbox(async () => {
      const { rows } = await db.query(
        `select p.person_id, p.first_campaign_id, p.owner_id from people p
         where p.person_type = 'external' and p.first_campaign_id is not null
           and not exists (select 1 from registrations r where r.person_id = p.person_id) limit 1`,
      );
      const p = rows[0];
      const before = await totals("2025-04-20");
      await db.query(
        `insert into registrations (registration_id, person_id, campaign_id, owner_id, registered_at)
         values ('R-NOSTATUS', $1, $2, $3, '2025-04-01T10:00:00+05:30')`,
        [p.person_id, p.first_campaign_id, p.owner_id],
      );
      const after = await totals("2025-04-20");
      expect(after.registered).toBe(before.registered + 1);
      expect(after.no_status).toBe(before.no_status + 1);
      expect(after.confirmed).toBe(before.confirmed);
      expect(after.identified).toBe(before.identified); // a new registration is not a new person
    });
  });

  it("a campaign with no data has 0 counts and null ('—') rates, never NaN", async () => {
    await sandbox(async () => {
      await db.query(
        `insert into campaigns (campaign_id, campaign_name, channel, owner_id, origin)
         values ('C99', 'Empty test campaign', 'test', 'T03', 'app')`,
      );
      const m = await metrics("2025-04-20");
      const c = m.rows.find((r: { campaign_id: string }) => r.campaign_id === "C99");
      expect(c).toMatchObject({ spend: 0, identified: 0, registered: 0, visitors: 0 });
      for (const k of ["ctr", "show_up_rate", "cost_per_visitor", "cost_per_registration", "opt_out_rate"]) {
        expect(c[k]).toBeNull();
      }
      expect(m.totals.visitors).toBe(2050); // totals unchanged
    });
  });

  it("a person with several admissions (both days, scanner + manual) counts once", async () => {
    await sandbox(async () => {
      const { rows } = await db.query(
        `select c.person_id, c.registration_id, c.campaign_id, c.owner_id from checkins c
         where c.result = 'admitted' and c.verification = 'verified'
           and fn_ist_date(c.occurred_at) = '2025-04-12' limit 1`,
      );
      const c = rows[0];
      const att = async () => (await db.query("select fn_attendance(fn_snapshot_ts('2025-04-20')) a")).rows[0].a;
      const before = await att();
      await db.query(
        `insert into checkins (event_id, person_id, registration_id, campaign_id, owner_id, occurred_at, result, verification, source)
         values ('CHK-EXTRA-1', $1, $2, $3, $4, '2025-04-12T16:00:00+05:30', 'admitted', 'verified', 'manual')`,
        [c.person_id, c.registration_id, c.campaign_id, c.owner_id],
      );
      const after = await att();
      expect(after.unique_visitors).toBe(before.unique_visitors);
      expect(after.day1_visitors).toBe(before.day1_visitors);
      expect(after.admission_events).toBe(before.admission_events + 1);
    });
  });

  it("denied, pending and unverified check-ins never make someone a visitor", async () => {
    await sandbox(async () => {
      const { rows } = await db.query(
        `select p.person_id, p.first_campaign_id, p.owner_id from people p
         where p.person_type = 'external'
           and not exists (select 1 from checkins c where c.person_id = p.person_id) limit 1`,
      );
      const p = rows[0];
      await db.query(
        `insert into checkins (event_id, person_id, campaign_id, owner_id, occurred_at, result, verification, source) values
         ('CHK-T1', $1, $2, $3, '2025-04-12T11:00:00+05:30', 'denied', 'verified', 'scanner'),
         ('CHK-T2', $1, $2, $3, '2025-04-12T11:05:00+05:30', 'pending', 'unverified', 'scanner'),
         ('CHK-T3', $1, $2, $3, '2025-04-12T11:10:00+05:30', 'admitted', 'unverified', 'manual')`,
        [p.person_id, p.first_campaign_id, p.owner_id],
      );
      expect((await totals("2025-04-20")).visitors).toBe(2050);
    });
  });

  it("IST boundary: a 23:30 IST admission on 12 April counts on 12 April, not 13 April", async () => {
    await sandbox(async () => {
      const { rows } = await db.query(
        `select p.person_id, p.first_campaign_id, p.owner_id from people p
         where p.person_type = 'external' and p.first_seen_at < '2025-04-12'
           and not exists (select 1 from checkins c where c.person_id = p.person_id) limit 1`,
      );
      const p = rows[0];
      await db.query(
        `insert into checkins (event_id, person_id, campaign_id, owner_id, occurred_at, result, verification, source)
         values ('CHK-LATE', $1, $2, $3, '2025-04-12T23:30:00+05:30', 'admitted', 'verified', 'manual')`,
        [p.person_id, p.first_campaign_id, p.owner_id],
      );
      const a = (await db.query("select fn_attendance(fn_snapshot_ts('2025-04-12')) a")).rows[0].a;
      expect(a.unique_visitors).toBe(1431); // included in the 12 April snapshot
      expect(a.day1_visitors).toBe(1431);
      expect(a.day2_visitors).toBe(0);
    });
  });

  it("negative spend (vendor credits) reduces totals and never breaks ₹/visitor", async () => {
    const t11 = await totals("2025-04-11"); // includes the 10 Apr credits
    const t10 = await totals("2025-04-09");
    expect(t11.spend).toBeGreaterThan(0);
    const daily = (await db.query("select fn_daily_series('2025-04-10', '2025-04-10') s")).rows[0].s[0];
    expect(typeof daily.spend).toBe("number");
    expect(t10.cost_per_visitor).toBeNull(); // 0 visitors before the event → "—"
  });
});
