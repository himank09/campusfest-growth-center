// Changed-data tests (brief §7.4, 24–28) at the metric level, plus write-path checks.
// These go through the real write layer (validation → fn_write → change_log) and the
// real metric functions. Every test restores what it changed.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getCampaignMetrics, getOverview } from "@/lib/metrics";
import * as w from "@/lib/writes";

config({ path: ".env.local", quiet: true });
const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const ACTOR = "vitest";

describe.skipIf(!hasDb)("changed data flows into the metrics", () => {
  let db: SupabaseClient;
  const o = () => ({ actor: ACTOR, db });

  beforeAll(() => {
    db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  });
  afterAll(async () => {
    // Remove only what these tests logged.
    await db?.from("change_log").delete().eq("actor", ACTOR);
  });

  it("24. editing a C02 spend row (+₹10,000) updates total spend and C02 ₹/visitor; then reverts", async () => {
    const { data: row } = await db
      .from("daily_marketing")
      .select("activity_id, marketing_spend_inr, updated_at")
      .eq("campaign_id", "C02")
      .eq("activity_date", "2025-03-03")
      .single();
    const before = await getCampaignMetrics("2025-04-20", db);
    try {
      const res = await w.updateDaily(row!.activity_id, { marketing_spend_inr: row!.marketing_spend_inr + 10000 }, {
        ...o(),
        expectedUpdatedAt: row!.updated_at,
      });
      expect(res.ok).toBe(true);
      const after = await getCampaignMetrics("2025-04-20", db);
      expect(after.totals.spend).toBe(before.totals.spend + 10000); // 2,84,000
      const c02 = after.rows.find((r) => r.campaign_id === "C02")!;
      expect(c02.spend).toBe(103000);
      expect(Number(c02.cost_per_visitor!.toFixed(1))).toBe(302.9); // 1,03,000 / 340
      // Snapshot before that day is unaffected (no leakage backwards).
      const feb = await getOverview("2025-02-28", db);
      expect(feb.totals.spend).toBe(135350);
      // The edit is in the change log.
      const { data: log } = await db
        .from("change_log")
        .select("field, old_value, new_value")
        .eq("row_id", row!.activity_id)
        .eq("actor", ACTOR);
      expect(log).toContainEqual({
        field: "marketing_spend_inr",
        old_value: String(row!.marketing_spend_inr),
        new_value: String(row!.marketing_spend_inr + 10000),
      });
    } finally {
      await w.updateDaily(row!.activity_id, { marketing_spend_inr: row!.marketing_spend_inr }, { ...o(), force: true });
    }
    expect((await getCampaignMetrics("2025-04-20", db)).totals.spend).toBe(274000);
  });

  it("a stale edit is refused with a conflict unless forced", async () => {
    const { data: row } = await db.from("daily_marketing").select("activity_id, clicks").eq("activity_id", "AD-C06-0120").single();
    const res = await w.updateDaily(row!.activity_id, { clicks: row!.clicks }, { ...o(), expectedUpdatedAt: "2020-01-01T00:00:00Z" });
    expect(res.conflict).toBe(true);
    expect(res.ok).toBe(false);
  });

  it("25. a new campaign C08 with daily rows appears in the campaign table; then removed", async () => {
    const created = await w.createCampaign(
      { campaign_name: "Test Campus Radio", channel: "radio", owner_id: "T05", status: "active" },
      o(),
    );
    expect(created.ok).toBe(true);
    const id = (created.row as { campaign_id: string }).campaign_id;
    expect(id).toBe("C08");
    const daily: string[] = [];
    try {
      for (const [date, spend] of [["2025-04-01", 2000], ["2025-04-02", 1500]] as const) {
        const d = await w.createDaily(
          { campaign_id: id, activity_date: date, impressions: 1000, clicks: 40, reported_reach: 800, landing_page_sessions: 30, registration_starts: 5, marketing_spend_inr: spend },
          o(),
        );
        expect(d.ok).toBe(true);
        daily.push((d.row as { activity_id: string }).activity_id);
      }
      const m = await getCampaignMetrics("2025-04-20", db);
      const c08 = m.rows.find((r) => r.campaign_id === id)!;
      expect(c08).toMatchObject({ campaign_name: "Test Campus Radio", spend: 3500, impressions: 2000, registered: 0, active_days: 2 });
      expect(c08.cost_per_visitor).toBeNull(); // no visitors → "—"
      expect(m.totals.spend).toBe(277500);
      // Deleting a campaign that has data is blocked with an explanation.
      const del = await w.deleteCampaign(id, o());
      expect(del.ok).toBe(false);
      expect(del.error).toMatch(/Archive it instead/);
    } finally {
      for (const a of daily) await w.deleteDaily(a, o());
      await w.deleteCampaign(id, o());
    }
    expect((await getCampaignMetrics("2025-04-20", db)).rows.some((r) => r.campaign_id === id)).toBe(false);
  });

  it("26. a new target version effective 2025-04-01 changes attainment only from that date", async () => {
    const t = await w.createTarget(
      {
        effective_at: "2025-04-01T00:00",
        target_version: "Test April plan",
        identified_external_people_goal: 3600,
        registration_goal: 3200,
        unique_external_visitors_goal: 2500,
        marketing_budget_inr: 320000,
      },
      o(),
    );
    expect(t.ok).toBe(true);
    try {
      const mar31 = await getOverview("2025-03-31", db);
      const apr1 = await getOverview("2025-04-01", db);
      const final = await getOverview("2025-04-20", db);
      expect(mar31.target?.target_version).toBe("Attendee revised plan");
      expect(mar31.kpis.visitors.goal).toBe(2200);
      expect(apr1.target?.target_version).toBe("Test April plan");
      expect(final.kpis.visitors.goal).toBe(2500);
      expect(Number((final.kpis.visitors.attainment! * 100).toFixed(1))).toBe(82.0); // 2050 / 2500
      expect(final.kpis.spend.goal).toBe(320000);
    } finally {
      await w.deleteTarget(String((t.row as { id: number }).id), o());
    }
    expect((await getOverview("2025-04-20", db)).kpis.visitors.goal).toBe(2200);
  });

  it("27. a new 'cancelled' status version lowers confirmed by 1 only from its effective time", async () => {
    // A registration that is confirmed at the end and whose last status change was before 5 April.
    const { data: hist } = await db
      .from("registration_history")
      .select("registration_id, status, effective_at")
      .lt("effective_at", "2025-04-05")
      .eq("status", "confirmed")
      .order("effective_at", { ascending: false })
      .limit(50);
    let regId: string | null = null;
    for (const h of hist ?? []) {
      const { data: later } = await db
        .from("registration_history")
        .select("history_id")
        .eq("registration_id", h.registration_id)
        .gt("effective_at", h.effective_at);
      const { data: reg } = await db.from("registrations").select("person_id").eq("registration_id", h.registration_id).single();
      const { data: p } = await db.from("people").select("person_type").eq("person_id", reg!.person_id).single();
      if (!later?.length && p?.person_type === "external") {
        regId = h.registration_id;
        break;
      }
    }
    expect(regId).not.toBeNull();
    const before4 = await getOverview("2025-04-04", db);
    const before6 = await getOverview("2025-04-06", db);
    const v = await w.addStatusVersion({ registration_id: regId!, status: "cancelled", effective_at: "2025-04-05T10:00" }, o());
    expect(v.ok).toBe(true);
    try {
      const after4 = await getOverview("2025-04-04", db);
      const after6 = await getOverview("2025-04-06", db);
      expect(after4.totals.confirmed).toBe(before4.totals.confirmed); // before the change: unchanged
      expect(after6.totals.confirmed).toBe(before6.totals.confirmed - 1);
      expect(after6.totals.cancelled).toBe(before6.totals.cancelled + 1);
      expect(after6.totals.registered).toBe(before6.totals.registered); // still one registration, one person
    } finally {
      await w.deleteStatusVersion((v.row as { history_id: string }).history_id, o());
    }
    expect((await getOverview("2025-04-20", db)).totals.confirmed).toBe(2500);
  });

  it("tasks: create, validate, update, delete, all logged", async () => {
    const bad = await w.createTask({ title: "", owner_id: "T99", due_date: "2025-13-01" }, o());
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.fieldErrors ?? {})).toEqual(expect.arrayContaining(["title", "due_date"]));
    const noOwner = await w.createTask({ title: "X", owner_id: "T99", due_date: "2025-04-30" }, o());
    expect(noOwner.fieldErrors?.owner_id).toMatch(/not a team member/);

    const t = await w.createTask({ title: "Test task <script>alert(1)</script>", owner_id: "T04", due_date: "2025-04-30", campaign_id: "C02" }, o());
    expect(t.ok).toBe(true);
    expect(t.warnings?.[0]).toMatch(/in the past/);
    const id = String((t.row as { id: number }).id);
    try {
      const u = await w.updateTask(id, { status: "in_progress" }, o());
      expect((u.row as { status: string }).status).toBe("in_progress");
      const { data: log } = await db.from("change_log").select("field").eq("table_name", "tasks").eq("row_id", id);
      expect(log!.map((l) => l.field)).toEqual(expect.arrayContaining(["(created)", "status"]));
    } finally {
      expect((await w.deleteTask(id, o())).ok).toBe(true);
    }
  });

  it("assumptions: ratios must be between 0 and 1; edits change the projection; restore defaults", async () => {
    const bad = await w.updateAssumption({ key: "showup_rate_C02", value: 1.5 }, o());
    expect(bad.fieldErrors?.value).toMatch(/between 0 and 1/);
    const ok = await w.updateAssumption({ key: "showup_rate_C02", value: 0.6 }, o());
    expect(ok.ok).toBe(true);
    try {
      const { data } = await db.rpc("fn_projection", { p_ts: "2025-04-20T23:59:59.999+05:30" });
      expect(data.projected.registered_visitors_base).toBe(1925 + 68); // 680 × (0.60 − 0.50)
    } finally {
      expect((await w.restoreDefaultAssumptions(o())).ok).toBe(true);
    }
    const { data } = await db.rpc("fn_projection", { p_ts: "2025-04-20T23:59:59.999+05:30" });
    expect(data.projected.base).toBe(2050);
  });

  it("28. reset to original data → golden values match again (tasks kept)", async () => {
    const t = await w.createTask({ title: "Survives reset", owner_id: "T03", due_date: "2026-12-31" }, o());
    // Make a visible change first, then reset.
    await w.updateDaily("AD-C06-0120", { marketing_spend_inr: 99999 }, { ...o(), force: true });
    expect((await getCampaignMetrics("2025-04-20", db)).totals.spend).not.toBe(274000);
    try {
      const r = await w.resetToOriginal(true, o());
      expect(r.ok).toBe(true);
      expect(r.row).toMatchObject({ daily_marketing: 481, registration_history: 5907, checkins: 3370, people: 3685 });
      const final = await getOverview("2025-04-20", db);
      expect([final.totals.identified, final.totals.registered, final.totals.confirmed, final.totals.visitors, final.totals.spend]).toEqual([
        3625, 2800, 2500, 2050, 274000,
      ]);
      const feb = await getOverview("2025-02-28", db);
      expect([feb.totals.identified, feb.totals.registered, feb.totals.spend]).toEqual([1614, 1114, 135350]);
      const { data: still } = await db.from("tasks").select("id").eq("id", (t.row as { id: number }).id);
      expect(still).toHaveLength(1);
    } finally {
      await w.deleteTask(String((t.row as { id: number }).id), o());
      await db.from("change_log").delete().eq("field", "reset_to_original").eq("actor", ACTOR);
    }
  });
});
