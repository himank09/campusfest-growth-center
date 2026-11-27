// AI proposals → tasks only through explicit confirmation (brief §7.2, §9).
// Uses the real tools and database functions; no language model involved.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runTool, type ToolContext } from "@/lib/ai/tools";

config({ path: ".env.local", quiet: true });
const hasDb = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

describe.skipIf(!hasDb)("AI actions and tools", () => {
  let db: SupabaseClient;
  let ctx: ToolContext;
  let sessionId: string;
  const createdTasks: number[] = [];

  beforeAll(async () => {
    db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const { data } = await db.from("chat_sessions").insert({ title: "vitest", actor: "vitest" }).select("id").single();
    sessionId = data!.id;
    ctx = { db, snapshotDate: "2025-04-20", sessionId, actor: "vitest", todayIst: "2026-11-27" };
  });
  afterAll(async () => {
    for (const id of createdTasks) await db.from("tasks").delete().eq("id", id);
    await db.from("ai_actions").delete().eq("session_id", sessionId);
    await db.from("chat_sessions").delete().eq("id", sessionId);
    await db.from("change_log").delete().eq("actor", "vitest");
  });

  const propose = async (extra: Record<string, unknown> = {}) =>
    (await runTool("propose_task", { title: "Fix Paid Social show-up", campaign: "paid socail", owner: "Arjun", due_date: "2026-12-04", priority: "high", rationale: "50% vs 78% median", evidence: "340/680", ...extra }, ctx)) as {
      action_id: number;
      proposed: Record<string, string | null>;
      missing_fields: string[];
    };

  it("propose_task does NOT create a task; it records a proposal (fuzzy-matching campaign and owner)", async () => {
    const { count: before } = await db.from("tasks").select("id", { count: "exact", head: true });
    const p = await propose();
    const { count: after } = await db.from("tasks").select("id", { count: "exact", head: true });
    expect(after).toBe(before);
    expect(p.proposed).toMatchObject({ campaign_id: "C02", owner_id: "T04", due_date: "2026-12-04" });
    const { data } = await db.from("ai_actions").select("status").eq("id", p.action_id).single();
    expect(data!.status).toBe("proposed");
  });

  it("a proposal without owner or due date reports the missing fields", async () => {
    const p = await propose({ owner: undefined, due_date: undefined });
    expect(p.missing_fields).toEqual(["owner", "due_date"]);
  });

  it("confirm creates exactly one task (double click → same task), source = ai", async () => {
    const p = await propose();
    const task = { title: "Fix Paid Social show-up", owner_id: "T04", due_date: "2026-12-04", campaign_id: "C02", priority: "high" };
    const [a, b] = await Promise.all([
      db.rpc("fn_confirm_ai_action", { p_id: p.action_id, p_task: task, p_actor: "vitest" }),
      db.rpc("fn_confirm_ai_action", { p_id: p.action_id, p_task: task, p_actor: "vitest" }),
    ]);
    expect(a.data.ok && b.data.ok).toBe(true);
    expect(a.data.task_id).toBe(b.data.task_id);
    createdTasks.push(a.data.task_id);
    const { data: rows } = await db.from("tasks").select("id, source, owner_id, linked_insight").eq("id", a.data.task_id);
    expect(rows).toHaveLength(1);
    expect(rows![0].source).toBe("ai");
    expect(rows![0].linked_insight.ai_action_id).toBe(p.action_id);
    // and the follow-up tool sees it
    const list = (await runTool("list_tasks", { owner: "Arjun" }, ctx)) as { tasks: { id: number }[] };
    expect(list.tasks.map((t) => t.id)).toContain(a.data.task_id);
  });

  it("reject creates no task, and a rejected proposal can't be confirmed later", async () => {
    const p = await propose();
    const { count: before } = await db.from("tasks").select("id", { count: "exact", head: true });
    const r = await db.rpc("fn_reject_ai_action", { p_id: p.action_id, p_actor: "vitest" });
    expect(r.data.ok).toBe(true);
    const c = await db.rpc("fn_confirm_ai_action", { p_id: p.action_id, p_task: { title: "x", owner_id: "T04", due_date: "2026-12-04" }, p_actor: "vitest" });
    expect(c.data.ok).toBe(false);
    const { count: after } = await db.from("tasks").select("id", { count: "exact", head: true });
    expect(after).toBe(before);
  });

  it("tools return the golden numbers and refuse bad input", async () => {
    const o = (await runTool("get_overview", {}, ctx)) as { verified_unique_external_visitors: { actual: number } };
    expect(o.verified_unique_external_visitors.actual).toBe(2050);
    expect((o as unknown as { excluded_from_goals: { identified_total: number } }).excluded_from_goals.identified_total).toBe(60);
    const calc = await runTool("calculate", { expression: "(93000+59000)/274000*100" }, ctx);
    expect(Number((calc.result as number).toFixed(1))).toBe(55.5);
    const sim = (await runTool("simulate_reallocation", { moves: [{ from: "Paid Social", to: "college partnerships", amount_inr: 30000 }] }, ctx)) as { total_net_visitors_ASSUMPTION: number };
    expect(Math.round(sim.total_net_visitors_ASSUMPTION)).toBe(263);
    expect(await runTool("query_data", { sql: "delete from v_tasks" }, ctx)).toHaveProperty("error");
    expect(await runTool("query_data", { sql: "select * from people" }, ctx)).toHaveProperty("error");
    const q = (await runTool("query_data", { sql: "select count(*) as n from v_people where person_type = 'external'" }, ctx)) as { rows: { n: number }[] };
    expect(q.rows[0].n).toBe(3625);
    expect(await runTool("get_overview", { snapshot_date: "not-a-date" }, ctx)).toHaveProperty("error");
    expect(await runTool("nope", {}, ctx)).toHaveProperty("error");
    const pace = (await runTool("get_pace", { snapshot_date: "2025-02-28" }, ctx)) as { registrations_actual: number };
    expect(pace.registrations_actual).toBe(1114);
  });
});
