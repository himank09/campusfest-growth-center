import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Content, Part } from "@google/genai";
import { z } from "zod";
import { getDb } from "@/lib/db/server";
import { friendlyError, geminiConfigured, getAi, withGemini } from "@/lib/ai/gemini";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { runTool, TOOL_DECLARATIONS, type ToolContext } from "@/lib/ai/tools";
import { clampSnapshot } from "@/lib/metrics/dates";
import { mockModelTurn } from "@/lib/ai/mock";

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

const MAX_TOOL_ROUNDS = 6;
// After ~20 s of tool use the model must answer with what it has (so answers land in ~30 s);
// an answer that has started streaming is never cut off.
const TOOL_BUDGET_MS = 20_000;
const HARD_LIMIT_MS = 55_000;
const HISTORY_MESSAGES = 16;

// Simple in-memory rate limit per IP (protects the free Gemini quota on a public demo).
const hits = new Map<string, number[]>();
const LIMIT = 20;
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
    return Response.json({ error: "Too many questions in a short time. Please wait a few minutes." }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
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
    db.from("change_log").select("table_name, row_id, field, actor, at").order("at", { ascending: false }).limit(5),
    db.from("field_guide").select("source_table, field, meaning").order("id"),
  ]);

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

  const systemInstruction = buildSystemPrompt({
    snapshotDate,
    todayIst: todayIst(),
    page: body.page ?? "/",
    selectedCampaign: body.campaign ?? null,
    campaigns: campaigns ?? [],
    team: team ?? [],
    recentEdits: edits ?? [],
    fieldGuide: guide ?? [],
  });
  const ctx: ToolContext = { db, snapshotDate, sessionId, actor, todayIst: todayIst() };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      const started = Date.now();
      const used: { name: string; args: unknown; result: unknown }[] = [];
      let answer = "";
      send({ type: "session", id: sessionId });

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
              const res = await getAi().models.generateContentStream({
                model,
                contents,
                config: {
                  systemInstruction,
                  temperature: 0.2,
                  abortSignal: signal,
                  tools: [{ functionDeclarations: TOOL_DECLARATIONS as unknown as never[] }],
                  toolConfig: forceAnswer ? { functionCallingConfig: { mode: "NONE" as never } } : undefined,
                },
              });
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
