// Decision calls and the reallocation simulator on the original data, plus pure checks.
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { describe, expect, it } from "vitest";
import { getCampaignMetrics } from "@/lib/metrics";
import { decide, DEFAULT_RULES, simulate, type SimCampaign } from "@/lib/metrics/decide";

config({ path: ".env.local", quiet: true });
const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const db = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const C: SimCampaign[] = [
  { campaign_id: "C02", campaign_name: "Paid Social", spend: 93000, cost_per_visitor: 93000 / 340 },
  { campaign_id: "C04", campaign_name: "College Partnerships", spend: 31000, cost_per_visitor: 31000 / 385 },
  { campaign_id: "C99", campaign_name: "New", spend: 0, cost_per_visitor: null },
];

describe("reallocation simulator (pure)", () => {
  it("Q12: ₹30k from Paid Social to College Partnerships ≈ +373 − 110 ≈ +263 visitors (linear)", () => {
    const r = simulate(C, [{ from: "C02", to: "C04", amount_inr: 30000 }], { budget: 300000, diminishing: 0 });
    expect(r.ok).toBe(true);
    expect(Math.round(r.moves[0].visitors_gained)).toBe(373);
    expect(Math.round(r.moves[0].visitors_lost)).toBe(110);
    expect(Math.round(r.total_net_visitors)).toBe(263);
    expect(r.spend_after).toBe(r.spend_before); // a move doesn't change total spend
    expect(r.assumptions.join(" ")).toMatch(/Assumption/);
  });

  it("diminishing returns reduce the gain", () => {
    const lin = simulate(C, [{ from: "C02", to: "C04", amount_inr: 30000 }], { budget: null, diminishing: 0 });
    const dim = simulate(C, [{ from: "C02", to: "C04", amount_inr: 30000 }], { budget: null, diminishing: 0.5 });
    expect(dim.total_net_visitors).toBeLessThan(lin.total_net_visitors);
  });

  it("blocks plans over budget and moves larger than a campaign's spend", () => {
    const over = simulate(C, [{ from: "UNALLOCATED", to: "C04", amount_inr: 200000 }], { budget: 150000, diminishing: 0 });
    expect(over.ok).toBe(false);
    expect(over.blocked[0]).toMatch(/over the ₹1,50,000 budget/);
    const tooMuch = simulate(C, [{ from: "C04", to: "C02", amount_inr: 50000 }], { budget: null, diminishing: 0 });
    expect(tooMuch.ok).toBe(false);
    expect(tooMuch.blocked[0]).toMatch(/only has ₹31,000/);
  });

  it("a campaign with no visitors gives a warning, not NaN", () => {
    const r = simulate(C, [{ from: "C02", to: "C99", amount_inr: 1000 }], { budget: null, diminishing: 0 });
    expect(Number.isFinite(r.total_net_visitors)).toBe(true);
    expect(r.warnings.join(" ")).toMatch(/no ₹\/visitor yet/);
  });
});

describe.skipIf(!hasDb)("decision calls on the original data (default rules)", () => {
  it("Scale cheap high-show-up campaigns, Stop Paid Social and Creator Partners, each with its rule", async () => {
    const m = await getCampaignMetrics("2025-04-20", db());
    const ctx = decide(m.rows, m.totals, DEFAULT_RULES);
    const call = Object.fromEntries(ctx.decisions.map((d) => [d.campaign_id, d.call]));
    expect(call).toEqual({ C04: "Scale", C05: "Scale", C06: "Scale", C07: "Scale", C02: "Stop", C03: "Stop", C01: "Watch" });
    const c02 = ctx.decisions.find((d) => d.campaign_id === "C02")!;
    expect(c02.reason).toBe(
      "₹/visitor ₹273.5 ≥ 2 × overall ₹133.7 = ₹267.3, and show-up 50.0% < median 78.0% − 15 pts = 63.0%.",
    );
    expect(ctx.decisions.find((d) => d.campaign_id === "C01")!.reason).toMatch(/^Borderline/);
  });

  it("before the event every campaign is Watch (no visitors yet)", async () => {
    const m = await getCampaignMetrics("2025-03-01", db());
    const ctx = decide(m.rows, m.totals, DEFAULT_RULES);
    expect(new Set(ctx.decisions.map((d) => d.call))).toEqual(new Set(["Watch"]));
  });

  it("a campaign with too little data is Watch", async () => {
    const m = await getCampaignMetrics("2025-04-20", db());
    const ctx = decide(m.rows, m.totals, { ...DEFAULT_RULES, watch_min_registrations: 300 });
    expect(ctx.decisions.find((d) => d.campaign_id === "C07")!.call).toBe("Watch"); // 200 registrations
    expect(ctx.decisions.find((d) => d.campaign_id === "C07")!.reason).toMatch(/Too little data: 200 registrations/);
  });
});
