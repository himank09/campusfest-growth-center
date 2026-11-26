// GOLDEN VALUES (build brief §5), checked through the same path the app uses:
// TypeScript wrapper → supabase-js rpc → Postgres metric function.
// Requires a freshly seeded database (npm run seed). Skipped without credentials.
// If a number here disagrees, investigate the metric; never "fix" the expected value.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";
import {
  getAttendance,
  getCampaignMetrics,
  getEngagement,
  getOverview,
  getRegistrationPace,
  getWeeklyRegistrations,
  getDailySeries,
} from "@/lib/metrics";
import type { CampaignMetrics, CampaignRow } from "@/lib/metrics/types";

config({ path: ".env.local", quiet: true });
const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

const pct = (r: number | null, d = 1) => (r === null ? null : Number((r * 100).toFixed(d)));
const r1 = (n: number | null) => (n === null ? null : Number(n.toFixed(1)));

describe.skipIf(!hasDb)("metrics engine: golden values", () => {
  let db: SupabaseClient;
  let final: CampaignMetrics;
  const row = (id: string | null): CampaignRow => final.rows.find((r) => r.campaign_id === id)!;

  beforeAll(async () => {
    db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
    final = await getCampaignMetrics("2025-04-20", db);
  });

  // ── Snapshots ──
  const SNAPSHOTS = [
    // date,       identified, registered, confirmed, cancelled, waitlisted, interested, visitors, spend, version
    ["2025-01-31", 211, 96, 55, 5, 1, 35, 0, 10950, "Attendee launch plan"],
    ["2025-02-28", 1614, 1114, 899, 76, 36, 103, 0, 135350, "Attendee launch plan"],
    ["2025-03-14", 2329, 1506, 1255, 106, 48, 97, 0, 189575, "Attendee launch plan"],
    ["2025-03-15", 2393, 1562, 1279, 107, 48, 128, 0, 189575, "Attendee revised plan"], // revised from 09:00
    ["2025-04-11", 3500, 2800, 2500, 183, 88, 29, 0, 276500, "Attendee revised plan"],
    ["2025-04-12", 3580, 2800, 2500, 183, 88, 29, 1430, 276500, "Attendee revised plan"],
    ["2025-04-13", 3625, 2800, 2500, 183, 88, 29, 2050, 276500, "Attendee revised plan"],
    ["2025-04-20", 3625, 2800, 2500, 183, 88, 29, 2050, 274000, "Attendee revised plan"],
  ] as const;

  it.each(SNAPSHOTS)("snapshot %s", async (date, idf, reg, conf, canc, wait, intr, vis, spend, version) => {
    const o = await getOverview(date, db);
    const t = o.totals;
    expect([t.identified, t.registered, t.confirmed, t.cancelled, t.waitlisted, t.interested, t.visitors, t.spend]).toEqual(
      [idf, reg, conf, canc, wait, intr, vis, spend],
    );
    expect(o.target?.target_version).toBe(version);
  });

  // ── Final snapshot KPIs ──
  it("final attainment vs the revised plan", async () => {
    const o = await getOverview("2025-04-20", db);
    expect(o.kpis.identified).toMatchObject({ actual: 3625, goal: 3600 });
    expect(pct(o.kpis.identified.attainment)).toBe(100.7);
    expect(o.kpis.registered).toMatchObject({ actual: 2800, goal: 3200 });
    expect(pct(o.kpis.registered.attainment)).toBe(87.5);
    expect(o.kpis.visitors).toMatchObject({ actual: 2050, goal: 2200 });
    expect(pct(o.kpis.visitors.attainment)).toBe(93.2);
    expect(o.kpis.spend).toMatchObject({ actual: 274000, goal: 300000, remaining: 26000 });
    expect(pct(o.kpis.spend.attainment)).toBe(91.3);
  });

  it("internal, staff and test people are excluded and reported separately", async () => {
    const o = await getOverview("2025-04-20", db);
    expect(o.excluded.identified_by_type).toEqual({ internal: 40, staff: 10, test: 10 });
    expect(o.totals.registered).toBe(2800); // the 40 internal registrations are not in here
  });

  it("budget on 1 March is ₹2,40,000 (launch plan); spend by 14 March is ₹1,89,575", async () => {
    const mar1 = await getOverview("2025-03-01", db);
    expect(mar1.target?.marketing_budget_inr).toBe(240000);
    expect(mar1.target?.target_version).toBe("Attendee launch plan");
    const mar14 = await getOverview("2025-03-14", db);
    expect(mar14.totals.spend).toBe(189575);
  });

  // ── Per campaign ──
  const CAMPAIGNS = [
    // id,  spend, impr,   clicks, identified, registered, confirmed, visitors, reg→visit %, ₹/visitor
    ["C01", 42000, 136929, 4862, 600, 520, 480, 390, 75.0, 107.7],
    ["C02", 93000, 325693, 6867, 960, 680, 580, 340, 50.0, 273.5],
    ["C03", 59000, 209666, 5274, 490, 350, 290, 175, 50.0, 337.1],
    ["C04", 31000, 150205, 6736, 500, 450, 420, 385, 85.6, 80.5],
    ["C05", 19000, 72438, 3453, 410, 350, 320, 275, 78.6, 69.1],
    ["C06", 14000, 68402, 2404, 290, 250, 225, 195, 78.0, 71.8],
    ["C07", 16000, 65682, 2474, 250, 200, 185, 165, 82.5, 97.0],
  ] as const;

  it.each(CAMPAIGNS)("campaign %s at the final snapshot", (id, spend, impr, clicks, idf, reg, conf, vis, showUp, cpv) => {
    const r = row(id);
    expect([r.spend, r.impressions, r.clicks, r.identified, r.registered, r.confirmed, r.visitors]).toEqual(
      [spend, impr, clicks, idf, reg, conf, vis],
    );
    expect(pct(r.show_up_rate)).toBe(showUp);
    expect(r1(r.cost_per_visitor)).toBe(cpv);
  });

  it("Unattributed / walk-in row: 125 identified, 0 registered, 125 visitors, no spend", () => {
    const u = row(null);
    expect(u.campaign_name).toBe("Unattributed / walk-in");
    expect([u.identified, u.registered, u.confirmed, u.visitors]).toEqual([125, 0, 0, 125]);
    expect(u.spend).toBeNull();
    expect(u.cost_per_visitor).toBeNull();
    expect(u.show_up_rate).toBeNull(); // 0 registered → "—", never NaN
  });

  it("campaign rows + unattributed row add up to the totals", () => {
    const t = final.totals;
    for (const k of ["identified", "registered", "confirmed", "visitors"] as const) {
      expect(final.rows.reduce((s, r) => s + r[k], 0)).toBe(t[k]);
    }
    expect(final.rows.reduce((s, r) => s + (r.spend ?? 0), 0)).toBe(t.spend);
    expect([t.identified, t.registered, t.confirmed, t.visitors, t.spend]).toEqual([3625, 2800, 2500, 2050, 274000]);
  });

  it("total reg→visit both ways, and ₹/visitor", () => {
    expect(pct(final.totals.visitors_per_registered)).toBe(73.2); // 2050 / 2800, includes walk-ins
    expect(pct(final.totals.show_up_rate, 2)).toBe(68.75); // 1925 / 2800, registered people only
    expect(r1(final.totals.cost_per_visitor)).toBe(133.7);
    expect(pct(final.totals.confirmed_to_visitor)).toBe(77.0);
  });

  it("Paid Social took ~34% of spend but produced 17.7% of registered visitors", () => {
    const c02 = row("C02");
    expect(pct(c02.share_of_spend)).toBe(33.9);
    expect(pct(c02.share_of_registered_visitors)).toBe(17.7);
    // Q9: Paid Social + Creator Partners = 1,52,000 / 2,74,000
    expect(pct(((row("C02").spend ?? 0) + (row("C03").spend ?? 0)) / final.totals.spend)).toBe(55.5);
  });

  // ── Attendance ──
  it("visitors: 2,050 = 1,925 registered + 125 walk-ins; days, both days, single days", async () => {
    const a = await getAttendance("2025-04-20", null, db);
    expect([a.unique_visitors, a.registered_visitors, a.walk_in_visitors]).toEqual([2050, 1925, 125]);
    expect([a.day1_visitors, a.day2_visitors, a.both_days, a.day1_only, a.day2_only]).toEqual([1430, 1345, 725, 705, 620]);
    expect(a.event_days).toEqual({ day1: "2025-04-12", day2: "2025-04-13" });
  });

  it("visitors by registration status: confirmed 1,925 (77.0%); cancelled, waitlisted, interested 0", async () => {
    const a = await getAttendance("2025-04-20", null, db);
    const by = Object.fromEntries(a.by_status.map((s) => [s.status, s]));
    expect(by.confirmed).toMatchObject({ registrations: 2500, visitors: 1925 });
    expect(pct(by.confirmed.visit_rate)).toBe(77.0);
    expect([by.cancelled.visitors, by.waitlisted.visitors, by.interested.visitors]).toEqual([0, 0, 0]);
    expect(by.waitlisted.registrations).toBe(88);
  });

  it("denied and pending check-ins are excluded but reported", async () => {
    const a = await getAttendance("2025-04-20", null, db);
    expect(a.denied_events).toBeGreaterThan(0);
    expect(a.pending_events).toBeGreaterThan(0);
    // admission events count events, not people: more events than visitors
    expect(a.admission_events).toBeGreaterThan(a.unique_visitors);
  });

  it("no visitors before the event; day 1 only on 12 April", async () => {
    expect((await getAttendance("2025-04-11", null, db)).unique_visitors).toBe(0);
    const d1 = await getAttendance("2025-04-12", null, db);
    expect([d1.unique_visitors, d1.day2_visitors]).toEqual([1430, 0]);
  });

  // ── Engagement ──
  it("engagement lift (association, not causation)", async () => {
    const e = await getEngagement("2025-04-20", null, db);
    expect(e.interpretation).toBe("association, not causation");
    const by = Object.fromEntries(e.effects.map((x) => [x.event_type, x]));
    expect([pct(by.brochure_download.did_visit_rate), pct(by.brochure_download.did_not_visit_rate)]).toEqual([74.7, 61.9]);
    expect([pct(by.event_question_submitted.did_visit_rate), pct(by.event_question_submitted.did_not_visit_rate)]).toEqual([79.4, 68.0]);
    expect([pct(by.nurture_email_opened.did_visit_rate), pct(by.nurture_email_opened.did_not_visit_rate)]).toEqual([68.9, 68.7]);
  });

  it("opt-outs: 229 distinct people; Paid Social 117 / 450 ≈ 26%, others ≈ 9–19%", async () => {
    const e = await getEngagement("2025-04-20", null, db);
    expect(e.opt_outs.distinct_people).toBe(229);
    const c02 = row("C02");
    expect([c02.opt_outs, c02.emails_sent]).toEqual([117, 450]);
    expect(pct(c02.opt_out_rate, 0)).toBe(26);
    for (const id of ["C01", "C03", "C04", "C05", "C06", "C07"]) {
      const rate = row(id).opt_out_rate!;
      expect(rate).toBeGreaterThan(0.08);
      expect(rate).toBeLessThan(0.19);
    }
  });

  // ── Pace and trends ──
  it("registration pace: share of the final 2,800 by days before the 12 Apr opening", async () => {
    const p = await getRegistrationPace("2025-04-20", db);
    expect(p.total_registrations).toBe(2800);
    const share = Object.fromEntries(p.points.map((x) => [x.days_before, pct(x.share)]));
    expect(share).toMatchObject({ 56: 21.0, 42: 40.9, 28: 55.8, 21: 67.5, 14: 80.1, 7: 92.2 });
  });

  it("weekly registrations fell from 249 to 174 in the week of 3 March", async () => {
    const w = await getWeeklyRegistrations("2025-04-20", db);
    const total = (wk: string) => w.filter((x) => x.week_start === wk).reduce((s, x) => s + x.registrations, 0);
    expect(total("2025-02-24")).toBe(249);
    expect(total("2025-03-03")).toBe(174);
  });

  it("daily series: cumulative registrations and the budget step on 15 March", async () => {
    const s = await getDailySeries("2025-03-14", "2025-03-15", null, db);
    expect(s.map((d) => [d.date, d.cum_registrations, d.cum_spend, d.budget, d.registration_goal])).toEqual([
      ["2025-03-14", 1506, 189575, 240000, 2800],
      ["2025-03-15", 1562, 189575, 300000, 3200],
    ]);
  });

  it("as of 28 Feb: 1,114 registrations and no later data (series ends that day)", async () => {
    const s = await getDailySeries("2025-02-01", "2025-02-28", null, db);
    expect(s.at(-1)).toMatchObject({ date: "2025-02-28", cum_registrations: 1114, cum_visitors: 0 });
  });
});
