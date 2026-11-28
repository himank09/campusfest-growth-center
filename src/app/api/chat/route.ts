import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Content, Part } from "@google/genai";
import { z } from "zod";
import { getDb } from "@/lib/db/server";
import { friendlyError, geminiConfigured, getAi, statusOf, withGemini } from "@/lib/ai/gemini";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { runTool, TOOL_DECLARATIONS, type ToolContext } from "@/lib/ai/tools";
import { clampSnapshot } from "@/lib/metrics/dates";
import { mockModelTurn } from "@/lib/ai/mock";
import { coverageTopics, dateInQuestion, pickPreloads } from "@/lib/ai/router";

// POST /api/chat → a stream of newline-delimited JSON events:
//   {type:"session", id}                 the chat session (created on first message)
//   {type:"tool_call", name, args}       the model asked for data
//   {type:"tool_result", name, result}   what the server returned (shown under "Show the data used")
//   {type:"action", action}              a proposed task awaiting the user's Confirm
//   {type:"text", delta}                 answer text as it streams
//   {type:"error", message, retryable}
//   {type:"done", message_id}

const Body = z.object({
  session_id: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(1).max(2000),
  snapshot_date: z.string().max(10).optional(),
  page: z.string().max(100).optional(),
  campaign: z.string().max(20).nullable().optional(),
});

// Allow up to 60 s on Vercel (answers normally take 3–10 s; slow model fallbacks can take longer).
export const maxDuration = 60;

const MAX_TOOL_ROUNDS = 6;
// Source-data tables: an edit to these changes numbers, so answers carry a note about it.
const DATA_TABLES = new Set(["daily_marketing", "campaigns", "targets", "registration_history", "assumptions", "decision_rules"]);
// After ~20 s of tool use the model must answer with what it has (so answers land in ~30 s);
// an answer that has started streaming is never cut off.
const TOOL_BUDGET_MS = 20_000;
const HARD_LIMIT_MS = 55_000;
const HISTORY_MESSAGES = 16;
// Models that rejected thinkingLevel (remembered per server instance).
const noLowThinking = new Set<string>();

// Simple in-memory rate limit per IP (protects the free Gemini quota on a public demo).
const hits = new Map<string, number[]>();
const LIMIT = 60;
const WINDOW_MS = 10 * 60_000;
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > LIMIT;
}

function todayIst() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

export async function POST(req: Request) {
  await connection();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) {
    return Response.json({ error: "Too many questions in a short time (60 per 10 minutes, to protect the shared free AI quota). Please wait a few minutes." }, { status: 429 });
  }
  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    const msg = typeof raw?.message === "string" ? raw.message.trim() : null;
    const error =
      msg === null ? "Send JSON like {\"message\": \"How are we doing?\"}."
      : !msg ? "Please type a question."
      : msg.length > 2000 ? "That question is too long (2,000 characters max). Please shorten it."
      : "Invalid request.";
    return Response.json({ error }, { status: 400 });
  }
  const body = parsed.data;
  const mock = process.env.GEMINI_MOCK === "1";
  if (!mock && !geminiConfigured()) {
    return Response.json({ error: "The AI analyst isn't configured: set GEMINI_API_KEY and GEMINI_MODEL." }, { status: 503 });
  }

  const db = getDb();
  const actorCookie = (await cookies()).get("actor")?.value;
  const actor = actorCookie ? decodeURIComponent(actorCookie).slice(0, 80) : "anonymous";
  const snapshotDate = clampSnapshot(body.snapshot_date).date;

  // Session + the user's message are saved before calling the model.
  let sessionId = body.session_id ?? null;
  if (sessionId) {
    const { data } = await db.from("chat_sessions").select("id").eq("id", sessionId).maybeSingle();
    if (!data) sessionId = null;
  }
  if (!sessionId) {
    const { data, error } = await db.from("chat_sessions").insert({ title: body.message.slice(0, 80), actor }).select("id").single();
    if (error) return Response.json({ error: error.message }, { status: 500 });
    sessionId = data.id as string;
  }
  await db.from("chat_messages").insert({ session_id: sessionId, role: "user", content: body.message, snapshot_date: snapshotDate });

  const [{ data: history }, { data: campaigns }, { data: team }, { data: edits }, { data: guide }] = await Promise.all([
    db.from("chat_messages").select("role, content").eq("session_id", sessionId).in("role", ["user", "assistant", "system"]).order("id", { ascending: false }).limit(60),
    db.from("campaigns").select("campaign_id, campaign_name, channel, owner_id, archived_at").order("campaign_id"),
    db.from("team_members").select("owner_id, name").eq("active", true),
    db.from("change_log").select("table_name, row_id, field, actor, at").neq("table_name", "*").order("at", { ascending: false }).limit(5),
    db.from("field_guide").select("source_table, field, meaning").order("id"),
  ]);

  // Answer cache: the same first question, for the same snapshot and campaign, asked again after
  // no data changed, gets the saved answer instantly. Saves free-tier model quota when the
  // same questions are asked repeatedly (demos, automated checks). Follow-ups never use it.
  if (!mock && (history ?? []).length === 1) {
    const cached = await findCachedAnswer(db, body.message, snapshotDate, body.campaign ?? null);
    if (cached) {
      const encoder = new TextEncoder();
      const sid = sessionId;
      const stream = new ReadableStream({
        async start(controller) {
          const send = (e: Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
          send({ type: "session", id: sid });
          for (const t of cached.tools) {
            send({ type: "tool_call", name: t.name, args: t.args });
            send({ type: "tool_result", name: t.name, result: t.result });
          }
          for (let i = 0; i < cached.content.length; i += 60) send({ type: "text", delta: cached.content.slice(i, i + 60) });
          const { data: saved } = await db
            .from("chat_messages")
            .insert({ session_id: sid, role: "assistant", content: cached.content, payload: { tools: cached.tools, cached: true }, snapshot_date: snapshotDate })
            .select("id")
            .single();
          send({ type: "done", message_id: saved?.id ?? null });
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
      });
    }
  }

  // History: the last N text messages verbatim; older questions summarised in one line (caps tokens).
  const msgs = (history ?? []).reverse();
  const recent = msgs.slice(-HISTORY_MESSAGES);
  const older = msgs.slice(0, -HISTORY_MESSAGES).filter((m) => m.role === "user");
  const contents: Content[] = [];
  if (older.length) {
    contents.push({ role: "user", parts: [{ text: `[Summary of earlier conversation] Earlier questions: ${older.map((m) => m.content?.slice(0, 120)).join(" | ")}` }] });
    contents.push({ role: "model", parts: [{ text: "Noted." }] });
  }
  for (const m of recent) {
    if (!m.content || (m.role === "system" && m.content.startsWith("Error:"))) continue;
    if (m.role === "assistant") contents.push({ role: "model", parts: [{ text: m.content }] });
    else contents.push({ role: "user", parts: [{ text: m.role === "system" ? `[App note] ${m.content}` : m.content }] });
  }

  const ctx: ToolContext = { db, snapshotDate, sessionId, actor, todayIst: todayIst() };
  // Free-tier friendly: run the three most-used tools up front (same functions the model would
  // call) and put their results in the prompt, so most questions need ONE model request, not 2–4.
  // A small keyword router adds the tool a question obviously needs, so smaller models
  // always have the right evidence in front of them (they sometimes skip tool calls).
  const PRELOAD = pickPreloads(body.message);
  // If the question names a date ("as of 28 Feb"), pre-load facts for THAT date, so no later
  // number is ever in front of the model for an earlier-date question.
  const named = dateInQuestion(body.message);
  const preloadDate = named ? clampSnapshot(named).date : snapshotDate;
  const preloadedResults = await Promise.all(PRELOAD.map((t) => runTool(t, { snapshot_date: preloadDate }, ctx)));
  const preloaded: Record<string, unknown> = Object.fromEntries(PRELOAD.map((t, i) => [t, preloadedResults[i]]));
  // Recommendation questions: pre-load a REAL simulation of the obvious move (worst Stop campaign →
  // best Scale campaign, up to ₹30k), so any "expected effect" is computed, not estimated by the model.
  const decisions = preloaded.get_decisions as { calls?: { campaign_id: string; call: string }[] } | undefined;
  const stop = decisions?.calls?.find((c) => c.call === "Stop");
  const scale = decisions?.calls?.find((c) => c.call === "Scale");
  if (stop && scale) {
    preloaded["simulate_reallocation (example: ₹30,000 from the first Stop to the first Scale campaign)"] = await runTool(
      "simulate_reallocation",
      { moves: [{ from: stop.campaign_id, to: scale.campaign_id, amount_inr: 30000 }], snapshot_date: preloadDate },
      ctx,
    );
  }
  // Questions about data we don't have: pre-load the exact coverage statement(s).
  for (const topic of coverageTopics(body.message)) {
    preloaded[`data_coverage:${topic}`] = await runTool("data_coverage", { topic }, ctx);
  }

  const systemInstruction = buildSystemPrompt({
    preloaded,
    preloadDate,
    snapshotDate,
    todayIst: todayIst(),
    page: body.page ?? "/",
    selectedCampaign: body.campaign ?? null,
    campaigns: campaigns ?? [],
    team: team ?? [],
    recentEdits: edits ?? [],
    fieldGuide: guide ?? [],
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      const started = Date.now();
      const used: { name: string; args: unknown; result: unknown }[] = [];
      let answer = "";
      send({ type: "session", id: sessionId });
      // Show the pre-loaded results under "Show the data used" like any other tool call.
      for (const t of Object.keys(preloaded)) {
        const result = preloaded[t];
        used.push({ name: `${t} (pre-loaded)`, args: { snapshot_date: preloadDate }, result });
        send({ type: "tool_call", name: `${t} (pre-loaded)`, args: { snapshot_date: preloadDate } });
        send({ type: "tool_result", name: `${t} (pre-loaded)`, result });
      }

      try {
        for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
          if (Date.now() - started > HARD_LIMIT_MS) throw Object.assign(new Error("timeout"), { status: 504 });
          // After 6 rounds of tools, or ~20 s, answer with what we have (no more tool calls).
          const forceAnswer = round === MAX_TOOL_ROUNDS || Date.now() - started > TOOL_BUDGET_MS;
          const parts: Part[] = [];

          if (mock) {
            // Recorded responses for end-to-end tests without an API key (GEMINI_MOCK=1).
            const turn = mockModelTurn(body.message, used);
            for (const p of turn) {
              parts.push(p);
              if (p.text) {
                answer += p.text;
                send({ type: "text", delta: p.text });
              }
            }
          } else {
            await withGemini(async (model, signal) => {
              parts.length = 0;
              const request = (thinking: boolean) =>
                getAi().models.generateContentStream({
                  model,
                  contents,
                  config: {
                    systemInstruction,
                    temperature: 0.2,
                    abortSignal: signal,
                    // Low thinking: answers start in ~1 s instead of 5–20 s; the facts are pre-loaded.
                    ...(thinking && !noLowThinking.has(model) ? { thinkingConfig: { thinkingLevel: "LOW" as never } } : {}),
                    tools: [{ functionDeclarations: TOOL_DECLARATIONS as unknown as never[] }],
                    toolConfig: forceAnswer ? { functionCallingConfig: { mode: "NONE" as never } } : undefined,
                  },
                });
              let res;
              try {
                res = await request(true);
              } catch (e) {
                if (statusOf(e) !== 400 || noLowThinking.has(model)) throw e;
                noLowThinking.add(model); // this model doesn't accept a thinking level
                res = await request(false);
              }
              for await (const chunk of res) {
                for (const p of chunk.candidates?.[0]?.content?.parts ?? []) {
                  parts.push(p);
                  if (p.text && !p.thought) {
                    answer += p.text;
                    send({ type: "text", delta: p.text });
                  }
                }
              }
            });
          }

          const calls = parts.filter((p) => p.functionCall);
          if (!calls.length) break;

          contents.push({ role: "model", parts });
          const responses: Part[] = [];
          for (const p of calls) {
            const { name = "", args, id } = p.functionCall!;
            send({ type: "tool_call", name, args });
            await db.from("chat_messages").insert({ session_id: sessionId, role: "tool_call", tool_name: name, payload: args ?? {}, snapshot_date: snapshotDate });
            const result = await runTool(name, args, ctx);
            used.push({ name, args, result });
            send({ type: "tool_result", name, result });
            if (name === "propose_task" && !("error" in result)) send({ type: "action", action: result });
            await db.from("chat_messages").insert({ session_id: sessionId, role: "tool_result", tool_name: name, payload: result, snapshot_date: snapshotDate });
            responses.push({ functionResponse: { name, id, response: result } });
          }
          contents.push({ role: "user", parts: responses });
        }

        if (!answer.trim()) {
          answer = "I couldn't produce an answer from the data for that. Could you rephrase or narrow the question?";
          send({ type: "text", delta: answer });
        }
        // Transparency, added by the server (not left to the model): if source data was edited
        // in the app recently, say so under the answer.
        const dataEdits = (edits ?? []).filter(
          (e) => DATA_TABLES.has(e.table_name) && Date.now() - new Date(e.at).getTime() < 7 * 86_400_000,
        );
        if (dataEdits.length) {
          const e = dataEdits[0];
          const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(e.at));
          const note = `\n\n_Note: the data includes edits made in the app (latest: ${e.table_name} ${e.row_id}${e.field ? ` · ${e.field}` : ""}, by ${e.actor ?? "unknown"}, ${when} IST). See Manage → Change log._`;
          answer += note;
          send({ type: "text", delta: note });
        }
        const { data: saved } = await db
          .from("chat_messages")
          .insert({ session_id: sessionId, role: "assistant", content: answer, payload: { tools: used }, snapshot_date: snapshotDate })
          .select("id")
          .single();
        send({ type: "done", message_id: saved?.id ?? null });
      } catch (e) {
        const f = friendlyError(e);
        const message = (e as Error)?.message === "timeout" ? "That took too long. Please retry or ask a narrower question." : f.message;
        await db.from("chat_messages").insert({ session_id: sessionId, role: "system", content: `Error: ${message}`, payload: { tools: used } });
        send({ type: "error", message, retryable: f.retryable });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}

type CachedTool = { name: string; args: unknown; result: unknown };
/** A saved answer to the same opening question, given after the last data change (24 h at most). */
async function findCachedAnswer(
  db: ReturnType<typeof getDb>,
  message: string,
  snapshotDate: string,
  campaign: string | null,
): Promise<{ content: string; tools: CachedTool[] } | null> {
  const { data: last } = await db.from("change_log").select("at").order("at", { ascending: false }).limit(1).maybeSingle();
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
  const since = last?.at && last.at > dayAgo ? last.at : dayAgo;
  const { data: asks } = await db
    .from("chat_messages")
    .select("id, session_id")
    .eq("role", "user")
    .eq("content", message)
    .eq("snapshot_date", snapshotDate)
    .gt("created_at", since)
    .order("id", { ascending: false })
    .limit(5);
  for (const a of asks ?? []) {
    // Only an opening question (nothing earlier in its session) counts.
    const { count } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("session_id", a.session_id).lt("id", a.id);
    if (count) continue;
    if (campaign) continue; // page-specific context: always ask the model
    const { data: ans } = await db
      .from("chat_messages")
      .select("content, payload, role")
      .eq("session_id", a.session_id)
      .gt("id", a.id)
      .in("role", ["assistant", "system"])
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (!ans || ans.role !== "assistant" || !ans.content) continue;
    const tools = ((ans.payload as { tools?: CachedTool[] } | null)?.tools ?? []) as CachedTool[];
    if (tools.some((t) => t.name.startsWith("propose_task"))) continue; // proposals need their own action row
    if (ans.content.startsWith("I couldn't produce")) continue;
    return { content: ans.content, tools };
  }
  return null;
}
