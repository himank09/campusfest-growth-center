import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb } from "@/lib/db/server";
import { snapshotTs } from "./dates";
import { decide, rulesFromRows } from "./decide";
import type {
  Attendance,
  CampaignMetrics,
  DailyPoint,
  Engagement,
  Overview,
  Pace,
  Projection,
  Assumption,
  Target,
  WeeklyRegistration,
} from "./types";

// Thin typed wrappers over the Postgres metric functions. All maths happens in SQL
// (supabase/migrations/0004_metrics.sql), so the dashboard, the decision page and the
// chatbot get identical numbers. Every function takes a snapshot DATE (IST) and
// converts it to the end of that day, 23:59:59.999 +05:30.
//
// `db` is injectable so tests can pass their own client.

async function rpc<T>(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return data as T;
}

/** For 'all campaigns' pass null; for walk-ins pass "UNATTRIBUTED". */
export type CampaignFilter = string | null;

export function getOverview(date: string, db = getDb()) {
  return rpc<Overview>(db, "fn_overview", { p_ts: snapshotTs(date) });
}

export function getCampaignMetrics(date: string, db = getDb()) {
  return rpc<CampaignMetrics>(db, "fn_campaign_metrics", { p_ts: snapshotTs(date) });
}

export function getAttendance(date: string, campaignId: CampaignFilter = null, db = getDb()) {
  return rpc<Attendance>(db, "fn_attendance", { p_ts: snapshotTs(date), p_campaign_id: campaignId });
}

export function getEngagement(date: string, campaignId: CampaignFilter = null, db = getDb()) {
  return rpc<Engagement>(db, "fn_engagement", { p_ts: snapshotTs(date), p_campaign_id: campaignId });
}

export function getDailySeries(from: string, to: string, campaignId: CampaignFilter = null, db = getDb()) {
  return rpc<DailyPoint[]>(db, "fn_daily_series", { p_from: from, p_to: to, p_campaign_id: campaignId });
}

export function getDailySpendByCampaign(from: string, to: string, db = getDb()) {
  return rpc<{ date: string; campaign_id: string; spend: number }[]>(db, "fn_daily_spend_by_campaign", {
    p_from: from,
    p_to: to,
  });
}

export function getWeeklyRegistrations(date: string, db = getDb()) {
  return rpc<WeeklyRegistration[]>(db, "fn_weekly_registrations", { p_ts: snapshotTs(date) });
}

export function getRegistrationPace(date: string, db = getDb()) {
  return rpc<Pace>(db, "fn_registration_pace", { p_ts: snapshotTs(date) });
}

export async function getTargetsHistory(db = getDb()): Promise<Target[]> {
  const { data, error } = await db
    .from("targets")
    .select("id, effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version, origin, created_by")
    .order("effective_at");
  if (error) throw new Error(`targets read failed: ${error.message}`);
  return data as Target[];
}

export function getProjection(date: string, db = getDb()) {
  return rpc<Projection>(db, "fn_projection", { p_ts: snapshotTs(date) });
}

export async function getAssumptions(db = getDb()): Promise<Assumption[]> {
  const { data, error } = await db.from("assumptions").select("*").order("key");
  if (error) throw new Error(`assumptions read failed: ${error.message}`);
  return (data as Assumption[]).map((a) => ({ ...a, value: Number(a.value) }));
}

/** Time of the most recent edit recorded in the change log (or null). */
export async function getLastChangedAt(db = getDb()): Promise<string | null> {
  const { data, error } = await db.from("change_log").select("at").order("at", { ascending: false }).limit(1);
  if (error) throw new Error(`change_log read failed: ${error.message}`);
  return data?.[0]?.at ?? null;
}

export async function getTeamMembers(db = getDb()): Promise<{ owner_id: string; name: string; active: boolean }[]> {
  const { data, error } = await db.from("team_members").select("owner_id, name, active").order("owner_id");
  if (error) throw new Error(`team_members read failed: ${error.message}`);
  return data ?? [];
}

export async function getDecisionRules(db = getDb()) {
  const { data, error } = await db.from("decision_rules").select("*").order("key");
  if (error) throw new Error(`decision_rules read failed: ${error.message}`);
  return (data ?? []).map((r) => ({ ...r, value: Number(r.value) })) as {
    key: string;
    value: number;
    description: string;
    updated_by: string | null;
    updated_at: string;
  }[];
}

/** Scale/Change/Stop/Watch calls at a snapshot, using the editable rules. Shared by Decide and the chatbot. */
export async function getDecisions(date: string, db = getDb()) {
  const [m, rules] = await Promise.all([getCampaignMetrics(date, db), getDecisionRules(db)]);
  return { metrics: m, context: decide(m.rows, m.totals, rulesFromRows(rules)), rules };
}
