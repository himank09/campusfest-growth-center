import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { connection } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/server";
import { TaskInput, fieldErrors } from "@/lib/writes/schemas";

// POST /api/ai-actions/<id>  { decision: "confirm", task: {...edited fields} } | { decision: "reject" }
// The ONLY way an AI proposal becomes a task: a human clicks Confirm on the card.
// Confirm is idempotent in the database (double-click → one task).

const Body = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("confirm"), task: z.unknown() }),
  z.object({ decision: z.literal("reject") }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/ai-actions/[id]">) {
  await connection();
  const { id } = await ctx.params;
  if (!/^\d{1,12}$/.test(id)) return Response.json({ ok: false, error: "Invalid id" }, { status: 400 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, error: "Invalid request" }, { status: 400 });

  const a = (await cookies()).get("actor")?.value;
  const actor = a ? decodeURIComponent(a).slice(0, 80) : "anonymous";
  const db = getDb();
  const { data: action } = await db.from("ai_actions").select("id, session_id, status").eq("id", id).maybeSingle();
  if (!action) return Response.json({ ok: false, error: "Proposal not found" }, { status: 404 });

  if (parsed.data.decision === "reject") {
    const { data, error } = await db.rpc("fn_reject_ai_action", { p_id: Number(id), p_actor: actor });
    if (error || !data.ok) return Response.json({ ok: false, error: error?.message ?? data.error }, { status: 409 });
    if (action.session_id)
      await db.from("chat_messages").insert({ session_id: action.session_id, role: "system", content: `The user REJECTED proposed task #${id}. No task was created.` });
    return Response.json({ ok: true });
  }

  // Confirm: the card's fields are validated exactly like a manual task (owner must exist, due date required).
  const t = TaskInput.safeParse(parsed.data.task);
  if (!t.success) return Response.json({ ok: false, error: "Please fill in the missing fields.", fieldErrors: fieldErrors(t.error) }, { status: 400 });
  const { data: owner } = await db.from("team_members").select("owner_id").eq("owner_id", t.data.owner_id).maybeSingle();
  if (!owner) return Response.json({ ok: false, error: "Owner is not a team member.", fieldErrors: { owner_id: "Not a team member" } }, { status: 400 });

  const { data, error } = await db.rpc("fn_confirm_ai_action", { p_id: Number(id), p_task: t.data, p_actor: actor });
  if (error || !data.ok) return Response.json({ ok: false, error: error?.message ?? data.error }, { status: 409 });
  if (!data.already && action.session_id) {
    await db.from("chat_messages").insert({
      session_id: action.session_id,
      role: "system",
      content: `The user CONFIRMED proposed task #${id}; task #${data.task_id} "${t.data.title}" was created (owner ${t.data.owner_id}, due ${t.data.due_date}, source ai).`,
    });
  }
  revalidatePath("/", "layout");
  return Response.json({ ok: true, task_id: data.task_id, already: data.already });
}
