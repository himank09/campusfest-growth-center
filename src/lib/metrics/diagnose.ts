// Diagnosis helpers. Pure functions over the outputs of the SQL metric functions,
// shared by the Diagnose page and (later) the chatbot tools. No new counting happens
// here: only comparisons, medians and interpolation of numbers the database produced.

import type { CampaignRow, WeeklyRegistration } from "./types";

export function median(values: number[]): number | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Funnel stages compared across campaigns, in funnel order. */
export const STAGES = [
  { key: "ctr", label: "impressions→clicks (CTR)" },
  { key: "identified_to_registered", label: "identified→registered" },
  { key: "registered_to_confirmed", label: "registered→confirmed" },
  { key: "show_up_rate", label: "registered→visitor" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];

/** Campaigns that are compared: real (not walk-in), not archived, with at least one registration. */
export function comparableCampaigns(rows: CampaignRow[]): CampaignRow[] {
  return rows.filter((r) => !r.is_unattributed && !r.archived_at && r.registered > 0);
}

export type Bottleneck = {
  campaign_id: string;
  campaign_name: string;
  stage: StageKey;
  stage_label: string;
  value: number;
  median: number;
  gap_pts: number; // value − median, in percentage points (negative = below median)
  text: string;
};

/**
 * For each campaign, the funnel stage whose conversion is furthest BELOW the
 * all-campaign median, in percentage points. Campaigns at or above the median on
 * every stage get no bottleneck.
 */
export function findBottlenecks(rows: CampaignRow[]): { medians: Record<StageKey, number | null>; bottlenecks: Bottleneck[] } {
  const comp = comparableCampaigns(rows);
  const medians = Object.fromEntries(
    STAGES.map((s) => [s.key, median(comp.map((r) => r[s.key]).filter((x): x is number => x !== null))]),
  ) as Record<StageKey, number | null>;

  const bottlenecks: Bottleneck[] = [];
  for (const r of comp) {
    let worst: Bottleneck | null = null;
    for (const s of STAGES) {
      const value = r[s.key];
      const med = medians[s.key];
      if (value === null || med === null) continue;
      const gap = (value - med) * 100;
      if (gap < 0 && (!worst || gap < worst.gap_pts)) {
        worst = {
          campaign_id: r.campaign_id!,
          campaign_name: r.campaign_name,
          stage: s.key,
          stage_label: s.label,
          value,
          median: med,
          gap_pts: Number(gap.toFixed(1)),
          text: `${r.campaign_name}: ${s.label} ${(value * 100).toFixed(1)}% vs median ${(med * 100).toFixed(1)}%`,
        };
      }
    }
    if (worst) bottlenecks.push(worst);
  }
  bottlenecks.sort((a, b) => a.gap_pts - b.gap_pts);
  return { medians, bottlenecks };
}

export type WeekChange = {
  week_start: string;
  previous_week_start: string;
  previous: number;
  current: number;
  change: number;
  contributors: { campaign_id: string | null; campaign_name: string; previous: number; current: number; change: number }[];
  text: string;
};

/**
 * Week-over-week change in registrations, with the campaigns that drove it.
 * Wording sticks to observations; the data records no reasons, so none are given.
 */
export function explainWeek(
  weekly: WeeklyRegistration[],
  weekStart: string,
  names: Record<string, string>,
): WeekChange {
  const prevStart = shiftWeek(weekStart, -1);
  const key = (id: string | null) => id ?? "__walkin";
  const ids = new Set(weekly.map((w) => key(w.campaign_id)));
  const sum = (wk: string, id?: string) =>
    weekly
      .filter((w) => w.week_start === wk && (id === undefined || key(w.campaign_id) === id))
      .reduce((s, w) => s + w.registrations, 0);

  const previous = sum(prevStart);
  const current = sum(weekStart);
  const change = current - previous;
  const contributors = [...ids]
    .map((id) => {
      const p = sum(prevStart, id);
      const c = sum(weekStart, id);
      const campaign_id = id === "__walkin" ? null : id;
      return { campaign_id, campaign_name: campaign_id ? (names[campaign_id] ?? campaign_id) : "Unattributed", previous: p, current: c, change: c - p };
    })
    .filter((c) => c.change !== 0)
    // biggest contributors in the direction of the overall change first
    .sort((a, b) => (change < 0 ? a.change - b.change : b.change - a.change));

  const verb = change < 0 ? "fell" : change > 0 ? "rose" : "were flat";
  const drivers = contributors
    .filter((c) => Math.sign(c.change) === Math.sign(change))
    .slice(0, 2)
    .map((c) => `${c.campaign_name} (${c.change > 0 ? "+" : ""}${c.change})`);
  const text =
    change === 0
      ? `Registrations were flat at ${current} in the week of ${weekStart}.`
      : `Registrations ${verb} from ${previous} to ${current} (${change > 0 ? "+" : ""}${change}) in the week of ${weekStart}` +
        (drivers.length ? `, driven mostly by ${drivers.join(" and ")}.` : ".");

  return { week_start: weekStart, previous_week_start: prevStart, previous, current, change, contributors, text };
}

export function shiftWeek(weekStart: string, weeks: number): string {
  const d = new Date(`${weekStart}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7 * weeks);
  return d.toISOString().slice(0, 10);
}

/** The Monday (IST calendar) starting the week that contains `date`. */
export function weekStartOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

/**
 * Pace curve value N days before opening, by linear interpolation between the
 * assumed points (share of final registrations). Outside the points: clamp.
 * `points` maps days_before → share.
 */
export function paceShare(points: Record<number, number>, daysBefore: number): number | null {
  const ks = Object.keys(points).map(Number).sort((a, b) => a - b); // 0, 7, 14, ...
  if (!ks.length) return null;
  if (daysBefore <= ks[0]) return points[ks[0]];
  if (daysBefore >= ks[ks.length - 1]) return points[ks[ks.length - 1]];
  for (let i = 0; i < ks.length - 1; i++) {
    const lo = ks[i];
    const hi = ks[i + 1];
    if (daysBefore >= lo && daysBefore <= hi) {
      const t = (daysBefore - lo) / (hi - lo);
      return points[lo] + t * (points[hi] - points[lo]);
    }
  }
  return null;
}

/** Days between two ISO dates (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Pace assumptions (keys "pace_share_tN") → { N: share }. */
export function pacePointsFromAssumptions(rows: { key: string; value: number }[]): Record<number, number> {
  const out: Record<number, number> = {};
  for (const r of rows) {
    const m = /^pace_share_t(\d+)$/.exec(r.key);
    if (m) out[Number(m[1])] = Number(r.value);
  }
  return out;
}
