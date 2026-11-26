// Diagnosis logic on the real final-snapshot numbers, plus pure-function unit checks.
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { describe, expect, it } from "vitest";
import { getCampaignMetrics, getProjection, getWeeklyRegistrations } from "@/lib/metrics";
import {
  daysBetween,
  explainWeek,
  findBottlenecks,
  median,
  paceShare,
  weekStartOf,
} from "@/lib/metrics/diagnose";

config({ path: ".env.local", quiet: true });
const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

describe("pure helpers", () => {
  it("median handles odd/even/empty", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });
  it("weeks start on Monday", () => {
    expect(weekStartOf("2025-03-09")).toBe("2025-03-03"); // Sunday → previous Monday
    expect(weekStartOf("2025-03-03")).toBe("2025-03-03");
  });
  it("pace curve interpolates between points and clamps outside them", () => {
    const pts = { 0: 1, 7: 0.9, 14: 0.8 };
    expect(paceShare(pts, 7)).toBeCloseTo(0.9);
    expect(paceShare(pts, 10)).toBeCloseTo(0.9 - (3 / 7) * 0.1);
    expect(paceShare(pts, 100)).toBe(0.8);
    expect(paceShare(pts, -5)).toBe(1);
    expect(daysBetween("2025-02-28", "2025-04-12")).toBe(43);
  });
});

describe.skipIf(!hasDb)("diagnosis on the original data", () => {
  it("bottleneck: Paid Social registered→visitor 50.0% vs median 78.0%", async () => {
    const m = await getCampaignMetrics("2025-04-20", db());
    const { medians, bottlenecks } = findBottlenecks(m.rows);
    expect(medians.show_up_rate).toBeCloseTo(0.78, 6);
    const c02 = bottlenecks.find((b) => b.campaign_id === "C02")!;
    expect(c02.text).toBe("Paid Social: registered→visitor 50.0% vs median 78.0%");
    const c03 = bottlenecks.find((b) => b.campaign_id === "C03")!;
    expect(c03.stage).toBe("show_up_rate");
    // the two biggest bottlenecks are the two low show-up campaigns
    expect(bottlenecks.slice(0, 2).map((b) => b.campaign_id).sort()).toEqual(["C02", "C03"]);
  });

  it("trend: registrations fell from 249 to 174 in the week of 3 March, with named contributors", async () => {
    const [w, m] = await Promise.all([getWeeklyRegistrations("2025-04-20", db()), getCampaignMetrics("2025-04-20", db())]);
    const names = Object.fromEntries(m.rows.filter((r) => r.campaign_id).map((r) => [r.campaign_id!, r.campaign_name]));
    const e = explainWeek(w, "2025-03-03", names);
    expect([e.previous, e.current, e.change]).toEqual([249, 174, -75]);
    expect(e.text).toMatch(/^Registrations fell from 249 to 174 \(-75\) in the week of 2025-03-03, driven mostly by /);
    // contributors add up to the total change
    expect(e.contributors.reduce((s, c) => s + c.change, 0)).toBe(-75);
  });

  it("projection with the original data and default assumptions reproduces 2,050 (1,925 + 125)", async () => {
    const p = await getProjection("2025-04-20", db());
    expect(p.projected.base).toBe(2050);
    expect(p.projected.registered_visitors_base).toBe(1925);
    expect(p.projected.walk_ins_base).toBe(125);
    expect(p.projected.low).toBeLessThan(p.projected.base);
    expect(p.projected.high).toBeGreaterThan(p.projected.base);
    // before the event the card must say it is assumption-based
    const pre = await getProjection("2025-03-01", db());
    expect(pre.event_started).toBe(false);
    expect(pre.actual_visitors).toBe(0);
  });
});
