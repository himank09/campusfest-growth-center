// Golden values from the build brief §5, checked against the spreadsheet itself.
// No database needed, so these run in CI too.
import { beforeAll, describe, expect, it } from "vitest";
import { excelDateToIstIso, readWorkbook, type Workbook } from "@/lib/ingest/excel";

let wb: Workbook;
beforeAll(async () => {
  wb = await readWorkbook("data/Attendee_Dataset.xlsx");
}, 60_000);

const unique = (rows: Record<string, unknown>[], id: string) => new Set(rows.map((r) => r[id])).size;
const countBy = (rows: Record<string, unknown>[], field: string) =>
  rows.reduce<Record<string, number>>((m, r) => {
    const k = String(r[field]);
    m[k] = (m[k] ?? 0) + 1;
    return m;
  }, {});

describe("deduplication (golden)", () => {
  it("Daily Marketing: 483 rows → 481 unique activity_id; duplicates are AD-C01-0228 and AD-C03-0213 at ₹0", () => {
    expect(wb.daily_marketing).toHaveLength(483);
    expect(unique(wb.daily_marketing, "activity_id")).toBe(481);
    const ids = wb.daily_marketing.map((r) => r.activity_id as string);
    const dups = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].sort();
    expect(dups).toEqual(["AD-C01-0228", "AD-C03-0213"]);
    for (const r of wb.daily_marketing.filter((r) => dups.includes(r.activity_id as string))) {
      expect(r.marketing_spend_inr).toBe(0);
    }
  });

  it("Registration History: 5,911 → 5,907", () => {
    expect(wb.registration_history).toHaveLength(5911);
    expect(unique(wb.registration_history, "history_id")).toBe(5907);
  });

  it("Check-ins: 3,390 → 3,370", () => {
    expect(wb.checkins).toHaveLength(3390);
    expect(unique(wb.checkins, "event_id")).toBe(3370);
  });

  it("People, Interactions, Registrations have no duplicates", () => {
    expect([wb.people.length, unique(wb.people, "person_id")]).toEqual([3685, 3685]);
    expect([wb.interactions.length, unique(wb.interactions, "interaction_id")]).toEqual([11650, 11650]);
    expect([wb.registrations.length, unique(wb.registrations, "registration_id")]).toEqual([2840, 2840]);
  });
});

describe("people (golden)", () => {
  it("person types: external 3,625 · internal 40 · staff 10 · test 10", () => {
    expect(countBy(wb.people, "person_type")).toEqual({ external: 3625, internal: 40, staff: 10, test: 10 });
  });

  it("first_touch_source: campaign 3,500 · walk_in 125 · internal_registration 40 · event_access 20", () => {
    expect(countBy(wb.people, "first_touch_source")).toEqual({
      campaign: 3500,
      walk_in: 125,
      internal_registration: 40,
      event_access: 20,
    });
  });

  it("700 person_ids are L-prefixed", () => {
    expect(wb.people.filter((p) => String(p.person_id).startsWith("L"))).toHaveLength(700);
  });

  it("825 external people never registered", () => {
    const registered = new Set(wb.registrations.map((r) => r.person_id));
    const neverRegistered = wb.people.filter((p) => p.person_type === "external" && !registered.has(p.person_id));
    expect(neverRegistered).toHaveLength(825);
  });

  it("3 person names are shared by different people (so we never count by name)", () => {
    const byName = new Map<string, Set<unknown>>();
    for (const p of wb.people) {
      const set = byName.get(p.person_name as string) ?? new Set();
      set.add(p.person_id);
      byName.set(p.person_name as string, set);
    }
    expect([...byName.values()].filter((ids) => ids.size > 1)).toHaveLength(3);
  });

  it("attribution: first_campaign_id equals the registration campaign for every registered person", () => {
    const firstCampaign = new Map(wb.people.map((p) => [p.person_id, p.first_campaign_id]));
    const mismatches = wb.registrations.filter((r) => firstCampaign.get(r.person_id) !== r.campaign_id);
    expect(mismatches).toHaveLength(0);
  });
});

describe("IST conversion on import", () => {
  // ExcelJS returns IST wall-clock times with their fields in UTC. 2025-04-12 23:30 IST
  // arrives as 2025-04-12T23:30:00Z and must become 23:30+05:30 (= 18:00 UTC), on 12 April.
  it("a 2025-04-12 23:30 IST check-in falls on 12 April, not 13 April", () => {
    const iso = excelDateToIstIso(new Date(Date.UTC(2025, 3, 12, 23, 30, 0)));
    expect(iso).toBe("2025-04-12T23:30:00+05:30");
    const instant = new Date(iso);
    expect(instant.toISOString()).toBe("2025-04-12T18:00:00.000Z");
    const istDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(instant);
    expect(istDay).toBe("2025-04-12");
  });

  it("an IST time just after midnight stays on its IST day (the previous day in UTC)", () => {
    const iso = excelDateToIstIso(new Date(Date.UTC(2025, 3, 13, 0, 15, 0)));
    const instant = new Date(iso);
    expect(instant.toISOString()).toBe("2025-04-12T18:45:00.000Z"); // still 12 Apr in UTC
    expect(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(instant)).toBe("2025-04-13");
  });

  it("parsed timestamps carry the +05:30 offset; daily rows are plain dates", () => {
    expect(wb.targets.map((t) => t.effective_at)).toEqual(["2025-01-15T09:00:00+05:30", "2025-03-15T09:00:00+05:30"]);
    expect(wb.daily_marketing[0].activity_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
