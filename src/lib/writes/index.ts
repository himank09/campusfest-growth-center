import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDb } from "@/lib/db/server";
import { HISTORY_END, HISTORY_START } from "@/lib/metrics/dates";
import {
  AssumptionUpdate,
  CampaignInput,
  CampaignPatch,
  DailyInput,
  DailyPatch,
  fieldErrors,
  istToTimestamp,
  StatusVersionInput,
  TargetInput,
  TaskInput,
  TaskPatch,
} from "./schemas";

// The write layer. Every edit made in the app goes through here:
//   1. validate with zod (and check referenced owners/campaigns exist),
//   2. call fn_write in Postgres, which writes the row AND its change_log entries atomically,
//   3. return warnings (allowed but unusual input) or a conflict if the row changed meanwhile.
// Server actions wrap these with the actor cookie and cache revalidation; tests call them directly.

export type WriteResult<T = Record<string, unknown>> = {
  ok: boolean;
  row?: T;
  error?: string;
  fieldErrors?: Record<string, string>;
  warnings?: string[];
  conflict?: boolean;
  current?: T; // the row as it is now, when there is a conflict
};

type Opts = { actor: string; db?: SupabaseClient; expectedUpdatedAt?: string | null; force?: boolean };

async function write<T>(
  table: string,
  op: "insert" | "update" | "delete",
  id: string | null,
  values: Record<string, unknown> | null,
  o: Opts,
): Promise<WriteResult<T>> {
  const db = o.db ?? getDb();
  const { data, error } = await db.rpc("fn_write", {
    p_table: table,
    p_op: op,
    p_id: id,
    p_values: values ?? {},
    p_actor: o.actor,
    p_expected_updated_at: o.expectedUpdatedAt ?? null,
    p_force: o.force ?? false,
  });
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  if (data.conflict) {
    return {
      ok: false,
      conflict: true,
      current: data.row,
      error: "This row was changed by someone else after you opened it. Review the current values, then save again to overwrite.",
    };
  }
  if (!data.ok) return { ok: false, error: data.error === "not_found" ? "Row not found (it may have been deleted)." : String(data.error) };
  return { ok: true, row: data.row as T };
}

function friendlyDbError(msg: string): string {
  if (/foreign key/i.test(msg) && /owner/i.test(msg)) return "That owner is not a team member.";
  if (/foreign key/i.test(msg) && /campaign/i.test(msg))
    return "This campaign is still referenced by data or tasks. Archive it instead of deleting.";
  if (/foreign key/i.test(msg)) return "This row is referenced by other data, so it can't be removed.";
  if (/duplicate key/i.test(msg)) return "A row with the same key already exists.";
  if (/check constraint/i.test(msg)) return "A value is outside the allowed range.";
  return msg;
}

async function exists(db: SupabaseClient, table: string, col: string, value: string) {
  const { count } = await db.from(table).select(col, { count: "exact", head: true }).eq(col, value);
  return (count ?? 0) > 0;
}

function validationError(e: import("zod").ZodError): WriteResult<never> {
  return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(e) };
}

function todayIst(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

// ─────────────────────────────── TASKS ───────────────────────────────

async function checkTaskRefs(db: SupabaseClient, v: { owner_id?: string; campaign_id?: string | null }): Promise<Record<string, string> | null> {
  if (v.owner_id && !(await exists(db, "team_members", "owner_id", v.owner_id)))
    return { owner_id: `${v.owner_id} is not a team member` };
  if (v.campaign_id && !(await exists(db, "campaigns", "campaign_id", v.campaign_id)))
    return { campaign_id: `Campaign ${v.campaign_id} does not exist` };
  return null;
}

function taskWarnings(v: { due_date?: string; status?: string }) {
  return v.due_date && v.due_date < todayIst() && v.status !== "done" ? [`Due date ${v.due_date} is in the past (allowed, flagged as overdue).`] : [];
}

export async function createTask(input: unknown, o: Opts & { source?: "manual" | "ai"; linkedInsight?: unknown }) {
  const p = TaskInput.safeParse(input);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const refErr = await checkTaskRefs(db, p.data);
  if (refErr) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: refErr } as WriteResult;
  const res = await write("tasks", "insert", null, {
    ...p.data,
    source: o.source ?? "manual",
    linked_insight: o.linkedInsight ?? null,
    created_by: o.actor,
  }, o);
  return { ...res, warnings: taskWarnings(p.data) };
}

export async function updateTask(id: string, patch: unknown, o: Opts) {
  const p = TaskPatch.safeParse(patch);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const refErr = await checkTaskRefs(db, p.data);
  if (refErr) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: refErr } as WriteResult;
  const res = await write("tasks", "update", id, p.data, o);
  return { ...res, warnings: taskWarnings(p.data) };
}

export function deleteTask(id: string, o: Opts) {
  return write("tasks", "delete", id, null, o);
}

// ─────────────────────────────── CAMPAIGNS ───────────────────────────────

export async function createCampaign(input: unknown, o: Opts) {
  const p = CampaignInput.safeParse(input);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  if (!(await exists(db, "team_members", "owner_id", p.data.owner_id)))
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { owner_id: "Not a team member" } } as WriteResult;
  // Next ID: C08, C09, ... (after the highest existing C-number).
  const { data } = await db.from("campaigns").select("campaign_id");
  const max = Math.max(0, ...(data ?? []).map((r) => Number(/^C(\d+)$/.exec(r.campaign_id)?.[1] ?? 0)));
  const campaign_id = `C${String(max + 1).padStart(2, "0")}`;
  return write("campaigns", "insert", null, { ...p.data, campaign_id, origin: "app" }, o);
}

export async function updateCampaign(id: string, patch: unknown, o: Opts) {
  const p = CampaignPatch.safeParse(patch);
  if (!p.success) return validationError(p.error);
  return write("campaigns", "update", id, p.data, o);
}

/** Soft delete: archived campaigns keep their data and history but leave comparisons. */
export function setCampaignArchived(id: string, archived: boolean, o: Opts) {
  return write("campaigns", "update", id, { archived_at: archived ? new Date().toISOString() : null }, o);
}

/** Hard delete only when nothing references the campaign; otherwise explain and suggest archiving. */
export async function deleteCampaign(id: string, o: Opts): Promise<WriteResult> {
  const db = o.db ?? getDb();
  const refs = await Promise.all(
    ["daily_marketing", "registrations", "interactions", "checkins", "tasks"].map(async (t) => {
      const { count } = await db.from(t).select("campaign_id", { count: "exact", head: true }).eq("campaign_id", id);
      return [t, count ?? 0] as const;
    }),
  );
  const used = refs.filter(([, n]) => n > 0);
  if (used.length) {
    return {
      ok: false,
      error: `Can't delete ${id}: it has ${used.map(([t, n]) => `${n} ${t.replace("_", " ")} row(s)`).join(", ")}. Archive it instead.`,
    };
  }
  return write("campaigns", "delete", id, null, o);
}

// ─────────────────────────────── DAILY METRICS ───────────────────────────────

function dailyWarnings(v: { impressions?: number; clicks?: number; activity_date?: string }) {
  const w: string[] = [];
  if (v.impressions !== undefined && v.clicks !== undefined && v.clicks > v.impressions)
    w.push(`Clicks (${v.clicks}) exceed impressions (${v.impressions}). Saved, but please check.`);
  if (v.activity_date && (v.activity_date < HISTORY_START || v.activity_date > HISTORY_END))
    w.push(`Date ${v.activity_date} is outside the covered range ${HISTORY_START}–${HISTORY_END}; it won't appear in snapshots inside that range.`);
  return w;
}

export async function createDaily(input: unknown, o: Opts) {
  const p = DailyInput.safeParse(input);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const { data: c } = await db.from("campaigns").select("owner_id").eq("campaign_id", p.data.campaign_id).maybeSingle();
  if (!c) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { campaign_id: "Unknown campaign" } } as WriteResult;
  const { count: sameDay } = await db
    .from("daily_marketing")
    .select("activity_id", { count: "exact", head: true })
    .eq("campaign_id", p.data.campaign_id)
    .eq("activity_date", p.data.activity_date);
  const activity_id = `AD-${p.data.campaign_id}-${p.data.activity_date.slice(5).replace("-", "")}-A${Date.now().toString(36).slice(-5).toUpperCase()}`;
  const res = await write("daily_marketing", "insert", null, { ...p.data, activity_id, owner_id: c.owner_id, origin: "app" }, o);
  const warnings = dailyWarnings(p.data);
  if (sameDay) warnings.push(`This campaign already had ${sameDay} row(s) for ${p.data.activity_date}; both now count.`);
  return { ...res, warnings };
}

export async function updateDaily(id: string, patch: unknown, o: Opts) {
  const p = DailyPatch.safeParse(patch);
  if (!p.success) return validationError(p.error);
  const res = await write("daily_marketing", "update", id, p.data, o);
  return { ...res, warnings: dailyWarnings(p.data) };
}

export function deleteDaily(id: string, o: Opts) {
  return write("daily_marketing", "delete", id, null, o);
}

// ─────────────────────────────── TARGETS & ASSUMPTIONS ───────────────────────────────

export async function createTarget(input: unknown, o: Opts) {
  const p = TargetInput.safeParse(input);
  if (!p.success) return validationError(p.error);
  return write("targets", "insert", null, {
    ...p.data,
    effective_at: istToTimestamp(p.data.effective_at),
    origin: "app",
    created_by: o.actor,
  }, o);
}

/** Only target versions added in the app can be deleted; the original plans stay. */
export async function deleteTarget(id: string, o: Opts): Promise<WriteResult> {
  const db = o.db ?? getDb();
  const { data } = await db.from("targets").select("origin").eq("id", id).maybeSingle();
  if (!data) return { ok: false, error: "Target version not found." };
  if (data.origin !== "app") return { ok: false, error: "Original target versions from the dataset can't be deleted." };
  return write("targets", "delete", id, null, o);
}

export async function updateAssumption(input: unknown, o: Opts) {
  const p = AssumptionUpdate.safeParse(input);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const { data } = await db.from("assumptions").select("unit").eq("key", p.data.key).maybeSingle();
  if (!data) return { ok: false, error: "Unknown assumption." } as WriteResult;
  if (data.unit === "ratio" && (p.data.value < 0 || p.data.value > 1))
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { value: "Enter a ratio between 0 and 1 (e.g. 0.75 for 75%)" } } as WriteResult;
  return write("assumptions", "update", p.data.key, { value: p.data.value, updated_by: o.actor }, o);
}

export async function restoreDefaultAssumptions(o: Opts): Promise<WriteResult> {
  const db = o.db ?? getDb();
  const { data, error } = await db.rpc("fn_seed_default_assumptions", { p_overwrite: true, p_actor: o.actor });
  if (error) return { ok: false, error: error.message };
  await db.from("change_log").insert({ table_name: "assumptions", row_id: "*", field: "restore_defaults", new_value: `${data} rows`, actor: o.actor });
  return { ok: true };
}

// ─────────────────────────────── REGISTRATION STATUS ───────────────────────────────

/** Adds a new status version (the history is versioned; nothing is overwritten). */
export async function addStatusVersion(input: unknown, o: Opts) {
  const p = StatusVersionInput.safeParse(input);
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const { data: reg } = await db
    .from("registrations")
    .select("registration_id, person_id, campaign_id, owner_id, registered_at")
    .eq("registration_id", p.data.registration_id)
    .maybeSingle();
  if (!reg) return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { registration_id: "Registration not found" } } as WriteResult;
  const effective_at = istToTimestamp(p.data.effective_at);
  const warnings: string[] = [];
  if (new Date(effective_at) < new Date(reg.registered_at)) warnings.push("This status takes effect before the registration was created.");
  const res = await write("registration_history", "insert", null, {
    history_id: `RH-APP-${Date.now().toString(36).toUpperCase()}`,
    registration_id: reg.registration_id,
    person_id: reg.person_id,
    campaign_id: reg.campaign_id,
    owner_id: reg.owner_id,
    effective_at,
    status: p.data.status,
    origin: "app",
  }, o);
  return { ...res, warnings };
}

export async function deleteStatusVersion(historyId: string, o: Opts): Promise<WriteResult> {
  const db = o.db ?? getDb();
  const { data } = await db.from("registration_history").select("origin").eq("history_id", historyId).maybeSingle();
  if (!data) return { ok: false, error: "Status version not found." };
  if (data.origin !== "app") return { ok: false, error: "Only status versions added in the app can be removed." };
  return write("registration_history", "delete", historyId, null, o);
}

// ─────────────────────────────── RESET ───────────────────────────────

export async function resetToOriginal(keepTasks: boolean, o: Opts): Promise<WriteResult> {
  const db = o.db ?? getDb();
  const { data, error } = await db.rpc("fn_reset_working_data", { p_keep_tasks: keepTasks, p_actor: o.actor });
  if (error) return { ok: false, error: error.message };
  return { ok: true, row: data };
}

// ─────────────────────────────── DECISION RULES ───────────────────────────────

export async function updateDecisionRule(input: unknown, o: Opts): Promise<WriteResult> {
  const p = AssumptionUpdate.safeParse(input); // same shape: { key, value }
  if (!p.success) return validationError(p.error);
  const db = o.db ?? getDb();
  const { data } = await db.from("decision_rules").select("key").eq("key", p.data.key).maybeSingle();
  if (!data) return { ok: false, error: "Unknown rule." };
  if (p.data.value < 0 || p.data.value > 1000)
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: { value: "Enter a value between 0 and 1000" } };
  return write("decision_rules", "update", p.data.key, { value: p.data.value, updated_by: o.actor }, o);
}
