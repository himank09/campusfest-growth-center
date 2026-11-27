// Scale / Change / Stop / Watch calls and the budget-reallocation simulator.
// Pure functions over the SQL metric outputs, shared by the Decide page and the chatbot,
// so a recommendation always cites the same rule and numbers.

import { median } from "./diagnose";
import type { CampaignRow, CampaignTotals } from "./types";

export type Rules = {
  scale_cost_ratio: number;
  stop_cost_ratio: number;
  stop_showup_gap: number;
  change_cost_ratio: number;
  change_showup_gap: number;
  watch_min_registrations: number;
  watch_min_active_days: number;
};

export const DEFAULT_RULES: Rules = {
  scale_cost_ratio: 0.75,
  stop_cost_ratio: 2,
  stop_showup_gap: 0.15,
  change_cost_ratio: 1.25,
  change_showup_gap: 0.1,
  watch_min_registrations: 30,
  watch_min_active_days: 7,
};

export function rulesFromRows(rows: { key: string; value: number | string }[]): Rules {
  const r = { ...DEFAULT_RULES };
  for (const row of rows) if (row.key in r) r[row.key as keyof Rules] = Number(row.value);
  return r;
}

export type Call = "Scale" | "Change" | "Stop" | "Watch";

export type Decision = {
  campaign_id: string;
  campaign_name: string;
  owner_id: string | null;
  owner_name: string | null;
  call: Call;
  /** Which rule fired, with the actual numbers. */
  reason: string;
  /** What to do, in one line. */
  action: string;
  cost_per_visitor: number | null;
  show_up_rate: number | null;
  registered: number;
  active_days: number;
  spend: number;
};

export type DecisionContext = {
  overall_cost_per_visitor: number | null;
  median_show_up: number | null;
  rules: Rules;
  decisions: Decision[];
};

const rs = (n: number | null) => (n === null ? "—" : `₹${n.toFixed(1)}`);
const pc = (n: number | null) => (n === null ? "—" : `${(n * 100).toFixed(1)}%`);

/**
 * One call per active (not archived) campaign, evaluated in this order:
 *   Watch  – too little data (fewer than N registrations or M active days, or no visitors yet)
 *   Scale  – ₹/visitor ≤ scale_cost_ratio × overall AND show-up ≥ median
 *   Stop   – ₹/visitor ≥ stop_cost_ratio × overall AND show-up < median − stop_showup_gap
 *   Change – one condition fails badly: cheap but show-up < median − change_showup_gap,
 *            or show-up ≥ median but ₹/visitor ≥ change_cost_ratio × overall
 *   Watch  – otherwise (borderline: no rule fired strongly)
 */
export function decide(rows: CampaignRow[], totals: CampaignTotals, rules: Rules): DecisionContext {
  const active = rows.filter((r) => !r.is_unattributed && !r.archived_at);
  const overall = totals.cost_per_visitor;
  const comparable = active.filter((r) => r.registered > 0 && r.show_up_rate !== null);
  const med = median(comparable.map((r) => r.show_up_rate!));

  const decisions = active.map((r): Decision => {
    const base = {
      campaign_id: r.campaign_id!,
      campaign_name: r.campaign_name,
      owner_id: r.owner_id,
      owner_name: r.owner_name,
      cost_per_visitor: r.cost_per_visitor,
      show_up_rate: r.show_up_rate,
      registered: r.registered,
      active_days: r.active_days ?? 0,
      spend: r.spend ?? 0,
    };
    const cpv = r.cost_per_visitor;
    const su = r.show_up_rate;

    if (r.registered < rules.watch_min_registrations || (r.active_days ?? 0) < rules.watch_min_active_days) {
      return {
        ...base,
        call: "Watch",
        reason: `Too little data: ${r.registered} registrations (rule: ≥ ${rules.watch_min_registrations}) and ${r.active_days ?? 0} active days (rule: ≥ ${rules.watch_min_active_days}).`,
        action: "Keep running and collect data before deciding.",
      };
    }
    if (cpv === null || su === null || overall === null || med === null) {
      return {
        ...base,
        call: "Watch",
        reason: "No verified visitors yet at this snapshot, so ₹/visitor and show-up can't be measured.",
        action: "Re-check after the event; judge earlier stages (cost per registration) meanwhile.",
      };
    }
    const scaleMax = rules.scale_cost_ratio * overall;
    const stopMin = rules.stop_cost_ratio * overall;
    if (cpv <= scaleMax && su >= med) {
      return {
        ...base,
        call: "Scale",
        reason: `₹/visitor ${rs(cpv)} ≤ ${rules.scale_cost_ratio} × overall ${rs(overall)} = ${rs(scaleMax)}, and show-up ${pc(su)} ≥ median ${pc(med)}.`,
        action: "Give it more budget; it turns rupees into attendees cheaply.",
      };
    }
    if (cpv >= stopMin && su < med - rules.stop_showup_gap) {
      return {
        ...base,
        call: "Stop",
        reason: `₹/visitor ${rs(cpv)} ≥ ${rules.stop_cost_ratio} × overall ${rs(overall)} = ${rs(stopMin)}, and show-up ${pc(su)} < median ${pc(med)} − ${(rules.stop_showup_gap * 100).toFixed(0)} pts = ${pc(med - rules.stop_showup_gap)}.`,
        action: "Stop or sharply cut spend and move it to Scale campaigns; or fix show-up first.",
      };
    }
    if (cpv <= overall && su < med - rules.change_showup_gap) {
      return {
        ...base,
        call: "Change",
        reason: `Cheap (₹/visitor ${rs(cpv)} ≤ overall ${rs(overall)}) but show-up ${pc(su)} < median ${pc(med)} − ${(rules.change_showup_gap * 100).toFixed(0)} pts.`,
        action: "Keep the reach, fix the drop-off between registration and attendance (reminders, confirmations).",
      };
    }
    if (su >= med && cpv >= rules.change_cost_ratio * overall) {
      return {
        ...base,
        call: "Change",
        reason: `Show-up ${pc(su)} ≥ median ${pc(med)} but ₹/visitor ${rs(cpv)} ≥ ${rules.change_cost_ratio} × overall = ${rs(rules.change_cost_ratio * overall)}.`,
        action: "Good attendees but expensive: cut the costliest placements or renegotiate rates.",
      };
    }
    return {
      ...base,
      call: "Watch",
      reason: `Borderline: ₹/visitor ${rs(cpv)} vs overall ${rs(overall)} (Scale needs ≤ ${rs(scaleMax)}), show-up ${pc(su)} vs median ${pc(med)}. No rule fired strongly.`,
      action: "Keep at the current level and monitor.",
    };
  });

  const order: Record<Call, number> = { Scale: 0, Change: 1, Stop: 2, Watch: 3 };
  decisions.sort((a, b) => order[a.call] - order[b.call] || (a.cost_per_visitor ?? 1e9) - (b.cost_per_visitor ?? 1e9));
  return { overall_cost_per_visitor: overall, median_show_up: med, rules, decisions };
}

// ─────────────────────────────── REALLOCATION SIMULATOR ───────────────────────────────

/** `from` may be "UNALLOCATED" to spend budget that hasn't been used yet. */
export type Move = { from: string; to: string; amount_inr: number };

export type SimCampaign = { campaign_id: string; campaign_name: string; spend: number; cost_per_visitor: number | null };

export type SimResult = {
  ok: boolean;
  blocked: string[]; // the plan can't be applied as entered
  warnings: string[];
  moves: {
    from: string;
    to: string;
    amount_inr: number;
    visitors_lost: number;
    visitors_gained: number;
    net_visitors: number;
    explanation: string;
  }[];
  total_net_visitors: number;
  spend_before: number;
  spend_after: number;
  budget: number | null;
  new_spend_by_campaign: Record<string, number>;
  assumptions: string[];
};

/**
 * Projected extra visitors from moving rupees between campaigns.
 *   Removing ₹A from a campaign loses A ÷ its current ₹/visitor visitors (linear).
 *   Adding ₹A to a campaign gains A ÷ its current ₹/visitor, reduced by diminishing returns:
 *     gained = (A ÷ ₹/visitor) ÷ (1 + d × A ÷ current spend)       (d = 0 → linear)
 * Assumes 2025 average ₹/visitor holds at the margin. That is an ASSUMPTION, not evidence.
 */
export function simulate(
  campaigns: SimCampaign[],
  moves: Move[],
  opts: { budget: number | null; diminishing: number },
): SimResult {
  const byId = new Map(campaigns.map((c) => [c.campaign_id, c]));
  const spend: Record<string, number> = Object.fromEntries(campaigns.map((c) => [c.campaign_id, c.spend]));
  const blocked: string[] = [];
  const warnings: string[] = [];
  const name = (id: string) => (id === "UNALLOCATED" ? "unallocated budget" : (byId.get(id)?.campaign_name ?? id));
  const d = Math.max(0, opts.diminishing);

  const results = moves
    .filter((m) => m.amount_inr > 0)
    .map((m) => {
      const from = m.from === "UNALLOCATED" ? null : byId.get(m.from);
      const to = byId.get(m.to);
      if (!to) blocked.push(`Unknown target campaign ${m.to}.`);
      if (m.from !== "UNALLOCATED" && !from) blocked.push(`Unknown source campaign ${m.from}.`);
      if (m.from === m.to) blocked.push(`Can't move money from ${name(m.from)} to itself.`);
      if (from && m.amount_inr > spend[from.campaign_id] + 1e-9)
        blocked.push(`Can't move ₹${m.amount_inr.toLocaleString("en-IN")} out of ${from.campaign_name}: it only has ₹${spend[from.campaign_id].toLocaleString("en-IN")} of spend left in this plan.`);

      const lost = from && from.cost_per_visitor ? m.amount_inr / from.cost_per_visitor : 0;
      const baseSpendTo = to ? Math.max(spend[to.campaign_id], 1) : 1;
      const linearGain = to && to.cost_per_visitor ? m.amount_inr / to.cost_per_visitor : 0;
      const gained = linearGain / (1 + (d * m.amount_inr) / baseSpendTo);
      if (to && !to.cost_per_visitor) warnings.push(`${to.campaign_name} has no ₹/visitor yet (no visitors), so its gain can't be estimated and counts as 0.`);
      if (from && !from.cost_per_visitor) warnings.push(`${from.campaign_name} has no ₹/visitor yet, so the loss from cutting it can't be estimated and counts as 0.`);

      if (from) spend[from.campaign_id] -= m.amount_inr;
      if (to) spend[to.campaign_id] += m.amount_inr;
      const r1 = (n: number) => Math.round(n * 10) / 10;
      return {
        from: m.from,
        to: m.to,
        amount_inr: m.amount_inr,
        visitors_lost: r1(lost),
        visitors_gained: r1(gained),
        net_visitors: r1(gained - lost),
        explanation:
          `₹${m.amount_inr.toLocaleString("en-IN")} from ${name(m.from)} to ${name(m.to)}: ` +
          `+${r1(gained)} (${to?.cost_per_visitor ? `₹${m.amount_inr.toLocaleString("en-IN")} ÷ ₹${to.cost_per_visitor.toFixed(1)}/visitor${d ? `, reduced for diminishing returns d=${d}` : ""}` : "no rate"})` +
          (from ? ` − ${r1(lost)} (₹${m.amount_inr.toLocaleString("en-IN")} ÷ ₹${from.cost_per_visitor?.toFixed(1) ?? "—"}/visitor)` : "") +
          ` = ${gained - lost >= 0 ? "+" : ""}${r1(gained - lost)} visitors.`,
      };
    });

  const spendBefore = campaigns.reduce((s, c) => s + c.spend, 0);
  const spendAfter = Object.values(spend).reduce((s, v) => s + v, 0);
  if (opts.budget !== null && spendAfter > opts.budget) {
    blocked.push(`Plan spends ₹${spendAfter.toLocaleString("en-IN")}, over the ₹${opts.budget.toLocaleString("en-IN")} budget by ₹${(spendAfter - opts.budget).toLocaleString("en-IN")}.`);
  }
  if (opts.budget === null) warnings.push("No budget in effect at this snapshot, so the plan can't be checked against one.");

  const total = Math.round(results.reduce((s, r) => s + r.net_visitors, 0) * 10) / 10;
  return {
    ok: blocked.length === 0,
    blocked,
    warnings: [...new Set(warnings)],
    moves: results,
    total_net_visitors: total,
    spend_before: spendBefore,
    spend_after: spendAfter,
    budget: opts.budget,
    new_spend_by_campaign: spend,
    assumptions: [
      "Assumption: each campaign's current average ₹ per verified visitor holds for the next rupee (linear).",
      d
        ? `Assumption: diminishing returns factor d = ${d} (each extra rupee buys fewer visitors as spend grows).`
        : "Assumption: no diminishing returns (d = 0). Real campaigns usually saturate, so treat gains as an upper bound.",
      "Not evidence: visitors don't respond to spend in isolation; timing, audience and creative matter.",
    ],
  };
}

// ─────────────────────────────── PRIORITY LIST ───────────────────────────────

export type Initiative = {
  id: string;
  title: string;
  campaign_id: string;
  owner_id: string | null;
  move: Move;
  expected_visitors: number;
  confidence: number; // 0–1, editable (Assumption)
  cost_inr: number;
  score: number; // expected × confidence ÷ (cost in ₹ lakh)
  rationale: string;
};

/**
 * Candidate initiatives from the calls: scale each Scale campaign with unused budget (or a
 * default amount), and move money out of each Stop campaign into the best Scale campaign.
 * Score = expected visitors × confidence ÷ cost (₹ lakh). Higher = do first.
 */
export function buildInitiatives(
  ctx: DecisionContext,
  sims: SimCampaign[],
  opts: { budget: number | null; spend: number; diminishing: number; amounts?: Record<string, number>; confidence?: Record<string, number> },
): Initiative[] {
  const scale = ctx.decisions.filter((d) => d.call === "Scale");
  const stop = ctx.decisions.filter((d) => d.call === "Stop");
  const change = ctx.decisions.filter((d) => d.call === "Change");
  const best = scale[0];
  const unused = opts.budget !== null ? Math.max(0, opts.budget - opts.spend) : 0;
  const out: Initiative[] = [];

  const add = (id: string, title: string, d: Decision, move: Move, defConf: number, rationale: string) => {
    const m = { ...move, amount_inr: opts.amounts?.[id] ?? move.amount_inr };
    const sim = simulate(sims, [m], { budget: null, diminishing: opts.diminishing });
    const expected = sim.total_net_visitors;
    const confidence = opts.confidence?.[id] ?? defConf;
    const cost = m.amount_inr;
    out.push({
      id,
      title,
      campaign_id: d.campaign_id,
      owner_id: d.owner_id,
      move: m,
      expected_visitors: expected,
      confidence,
      cost_inr: cost,
      score: cost > 0 ? Math.round(((expected * confidence) / (cost / 100000)) * 10) / 10 : 0,
      rationale: `${rationale} ${sim.moves[0]?.explanation ?? ""}`,
    });
  };

  for (const s of scale) {
    const amount = unused > 0 ? Math.round(unused / scale.length / 1000) * 1000 || 1000 : 10000;
    add(`scale-${s.campaign_id}`, `Scale ${s.campaign_name}${unused > 0 ? " with unused budget" : ""}`, s,
      { from: "UNALLOCATED", to: s.campaign_id, amount_inr: amount }, 0.7,
      s.reason);
  }
  if (best) {
    for (const s of stop) {
      add(`move-${s.campaign_id}-${best.campaign_id}`, `Move ₹ from ${s.campaign_name} to ${best.campaign_name}`, s,
        { from: s.campaign_id, to: best.campaign_id, amount_inr: Math.min(30000, Math.round(s.spend / 1000) * 1000) }, 0.6,
        s.reason);
    }
  }
  for (const c of change) {
    out.push({
      id: `fix-${c.campaign_id}`,
      title: `Fix ${c.campaign_name}: ${c.action}`,
      campaign_id: c.campaign_id,
      owner_id: c.owner_id,
      move: { from: c.campaign_id, to: c.campaign_id, amount_inr: 0 },
      expected_visitors: 0,
      confidence: opts.confidence?.[`fix-${c.campaign_id}`] ?? 0.5,
      cost_inr: 0,
      score: 0,
      rationale: `${c.reason} Expected effect not estimated: the data doesn't show what a fix would recover.`,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}
