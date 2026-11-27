import { connection } from "next/server";
import { getDb } from "@/lib/db/server";

// GET /api/chat/history?session=<uuid> → saved messages (with the tools each answer used),
// AI proposals for the session, plus the team and campaign lists the confirmation cards need.
export async function GET(req: Request) {
  await connection();
  const session = new URL(req.url).searchParams.get("session");
  const db = getDb();
  const [{ data: team }, { data: campaigns }] = await Promise.all([
    db.from("team_members").select("owner_id, name").eq("active", true).order("owner_id"),
    db.from("campaigns").select("campaign_id, campaign_name").is("archived_at", null).order("campaign_id"),
  ]);
  let messages: unknown[] = [];
  let actions: unknown[] = [];
  if (session && /^[0-9a-f-]{36}$/i.test(session)) {
    const [{ data: m }, { data: a }] = await Promise.all([
      db
        .from("chat_messages")
        .select("id, role, content, payload, created_at")
        .eq("session_id", session)
        .in("role", ["user", "assistant", "system"])
        .order("id")
        .limit(200),
      db.from("ai_actions").select("id, proposed, status, resulting_task_id, created_at").eq("session_id", session).order("id"),
    ]);
    messages = m ?? [];
    actions = a ?? [];
  }
  return Response.json({ messages, actions, team: team ?? [], campaigns: campaigns ?? [] });
}
