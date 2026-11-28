"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BotIcon, CheckIcon, Loader2Icon, RotateCcwIcon, SendIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { inputCls } from "@/components/manage/form-kit";
import { clampSnapshot } from "@/lib/metrics/dates";

type ToolUse = { name: string; args?: unknown; result?: unknown };
type Proposal = {
  action_id: number;
  proposed: {
    title: string;
    description: string;
    campaign_id: string | null;
    owner_id: string | null;
    due_date: string | null;
    priority: "low" | "medium" | "high";
  };
  status?: "proposed" | "confirmed" | "rejected";
  task_id?: number | null;
};
type Msg = {
  role: "user" | "assistant" | "note";
  text: string;
  tools: ToolUse[];
  proposals: Proposal[];
  error?: { message: string; retryable: boolean };
  streaming?: boolean;
};
type Meta = { team: { owner_id: string; name: string }[]; campaigns: { campaign_id: string; campaign_name: string }[] };

const SUGGESTIONS = [
  "How are we doing?",
  "Did we hit our targets?",
  "Where is our biggest bottleneck?",
  "Paid Social isn't working, what should we do?",
  "Which college sent the most attendees?",
];
const STORE = "analyst_session";

/** The AI Growth Analyst chat. Used in the side panel and on /analyst. */
export function AnalystChat({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const snapshot = clampSnapshot(sp.get("date")).date;
  const campaign = /^\/campaigns\/([^/]+)/.exec(pathname)?.[1] ?? sp.get("campaign");

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [meta, setMeta] = useState<Meta>({ team: [], campaigns: [] });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const lastSnapshot = useRef(snapshot);
  const bottom = useRef<HTMLDivElement>(null);

  // Restore the saved conversation (persisted server-side; the session id lives in this browser).
  useEffect(() => {
    const id = localStorage.getItem(STORE);
    fetch(`/api/chat/history${id ? `?session=${id}` : ""}`)
      .then((r) => r.json())
      .then((d) => {
        setMeta({ team: d.team, campaigns: d.campaigns });
        if (!id || !d.messages.length) return;
        setSessionId(id);
        const actions: (Proposal & { created_at: string })[] = d.actions.map(
          (a: { id: number; proposed: Proposal["proposed"]; status: Proposal["status"]; resulting_task_id: number | null; created_at: string }) => ({
            action_id: a.id,
            proposed: a.proposed,
            status: a.status,
            task_id: a.resulting_task_id,
            created_at: a.created_at,
          }),
        );
        const restored: Msg[] = d.messages.map((m: { role: string; content: string; payload: { tools?: ToolUse[] } | null; created_at: string }) => ({
          role: m.role === "system" ? "note" : m.role,
          text: m.content ?? "",
          tools: m.payload?.tools ?? [],
          proposals: [],
        }));
        // Attach each proposal to the assistant message that made it.
        for (const a of actions) {
          const target = [...restored].reverse().find((m) => m.role === "assistant" && m.tools.some((t) => t.name === "propose_task" && (t.result as { action_id?: number })?.action_id === a.action_id));
          if (target) target.proposals.push(a);
        }
        setMsgs(restored);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [msgs]);

  const send = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || busy) return;
      setInput("");
      setBusy(true);
      const notes: Msg[] = [];
      if (lastSnapshot.current !== snapshot && msgs.length) {
        notes.push({ role: "note", text: `Snapshot changed to ${snapshot}; answers now use that date.`, tools: [], proposals: [] });
      }
      lastSnapshot.current = snapshot;
      setMsgs((m) => [...m, ...notes, { role: "user", text: message, tools: [], proposals: [] }, { role: "assistant", text: "", tools: [], proposals: [], streaming: true }]);
      const patch = (fn: (m: Msg) => Msg) => setMsgs((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ session_id: sessionId, message, snapshot_date: snapshot, page: pathname, campaign }),
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => ({}));
          patch((m) => ({ ...m, streaming: false, error: { message: j.error ?? "The analyst is unavailable.", retryable: res.status !== 503 } }));
          return;
        }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            if (!line.trim()) continue;
            const e = JSON.parse(line);
            if (e.type === "session") {
              setSessionId(e.id);
              localStorage.setItem(STORE, e.id);
            } else if (e.type === "text") patch((m) => ({ ...m, text: m.text + e.delta }));
            else if (e.type === "tool_call") patch((m) => ({ ...m, tools: [...m.tools, { name: e.name, args: e.args }] }));
            else if (e.type === "tool_result")
              patch((m) => {
                const tools = [...m.tools];
                const i = tools.findLastIndex((t) => t.name === e.name && t.result === undefined);
                if (i >= 0) tools[i] = { ...tools[i], result: e.result };
                return { ...m, tools };
              });
            else if (e.type === "action") patch((m) => ({ ...m, proposals: [...m.proposals, { ...e.action, status: "proposed" }] }));
            else if (e.type === "error") patch((m) => ({ ...m, error: { message: e.message, retryable: e.retryable } }));
          }
        }
        patch((m) => ({ ...m, streaming: false }));
      } catch {
        patch((m) => ({ ...m, streaming: false, error: { message: "Connection lost. The dashboard still works; retry the question.", retryable: true } }));
      } finally {
        setBusy(false);
      }
    },
    [busy, campaign, msgs.length, pathname, sessionId, snapshot],
  );

  const retry = () => {
    const lastUser = [...msgs].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMsgs((m) => m.slice(0, -2));
    void send(lastUser.text);
  };

  const newChat = () => {
    localStorage.removeItem(STORE);
    setSessionId(null);
    setMsgs([]);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2 text-xs text-muted-foreground">
        <span>
          Answers use data up to the end of <strong>{snapshot}</strong> (IST){campaign ? ` · page campaign ${campaign}` : ""}.
        </span>
        <Button size="sm" variant="ghost" onClick={newChat} disabled={busy}>
          New chat
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {!msgs.length && (
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Ask about CampusFest&apos;s funnel, campaigns, targets, budget or tasks. Every number comes from the data; the analyst
              says when the data can&apos;t answer.
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full bg-card px-3 py-1.5 text-xs ring-1 ring-foreground/10 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary hover:text-primary-foreground hover:shadow-md active:translate-y-0">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <Message key={i} m={m} meta={meta} onRetry={retry} onAfterDecision={(note) => send(note)} compact={compact} />
        ))}
        <div ref={bottom} />
      </div>

      <form
        className="flex gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <label htmlFor="analyst-input" className="sr-only">
          Ask the analyst
        </label>
        <textarea
          id="analyst-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          rows={compact ? 2 : 3}
          maxLength={2000}
          placeholder="e.g. Which campaign has the lowest cost per attendee?"
          className={`${inputCls} h-auto flex-1 resize-none py-1.5`}
        />
        <Button type="submit" disabled={busy || !input.trim()} aria-label="Send">
          {busy ? <Loader2Icon className="size-4 animate-spin" /> : <SendIcon className="size-4" />}
        </Button>
      </form>
    </div>
  );
}

function Message({
  m,
  meta,
  onRetry,
  onAfterDecision,
  compact,
}: {
  m: Msg;
  meta: Meta;
  onRetry: () => void;
  onAfterDecision: (note: string) => void;
  compact: boolean;
}) {
  if (m.role === "note") {
    return <p className="text-center text-xs text-muted-foreground">{m.text}</p>;
  }
  if (m.role === "user") {
    return (
      <div className="msg-in ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm whitespace-pre-wrap text-primary-foreground shadow-sm">{m.text}</div>
    );
  }
  return (
    <div className="msg-in max-w-full space-y-2 rounded-2xl rounded-bl-md bg-card px-3.5 py-2.5 text-sm shadow-sm ring-1 ring-foreground/8">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <BotIcon className="size-3.5" aria-hidden /> Growth Analyst
      </div>
      {m.streaming && !m.text && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <span className="typing-dots" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          {m.tools.length ? `Checking the data (${m.tools.map((t) => t.name).join(", ")})…` : "Thinking…"}
        </p>
      )}
      {m.text && (
        <div className="prose prose-sm max-w-none dark:prose-invert [&_table]:text-xs [&_td]:border [&_td]:px-1 [&_th]:border [&_th]:px-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_h3]:font-semibold [&_p]:my-1.5">
          {/* react-markdown escapes raw HTML, so model output can't inject scripts */}
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
        </div>
      )}
      {m.proposals.map((p) => (
        <ProposalCard key={p.action_id} p={p} meta={meta} onAfterDecision={onAfterDecision} />
      ))}
      {m.error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-md border border-destructive p-2 text-xs text-destructive">
          <span>{m.error.message}</span>
          {m.error.retryable && (
            <Button size="sm" variant="outline" onClick={onRetry}>
              <RotateCcwIcon className="size-3.5" /> Retry
            </Button>
          )}
        </div>
      )}
      {m.tools.length > 0 && !m.streaming && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Show the data used ({m.tools.length} tool call{m.tools.length > 1 ? "s" : ""})</summary>
          <ol className="mt-2 space-y-2">
            {m.tools.map((t, i) => (
              <li key={i} className="rounded border bg-background p-2">
                <p className="font-mono font-medium">
                  {t.name}({t.args && Object.keys(t.args as object).length ? JSON.stringify(t.args) : ""})
                </p>
                <pre className={`mt-1 overflow-auto whitespace-pre-wrap break-all text-[11px] text-muted-foreground ${compact ? "max-h-40" : "max-h-72"}`}>
                  {JSON.stringify(t.result, null, 1)?.slice(0, 4000)}
                </pre>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/** Confirmation card: the task is created only when the user clicks Confirm. */
function ProposalCard({ p, meta, onAfterDecision }: { p: Proposal; meta: Meta; onAfterDecision: (note: string) => void }) {
  const [v, setV] = useState({
    title: p.proposed.title,
    description: p.proposed.description ?? "",
    owner_id: p.proposed.owner_id ?? "",
    due_date: p.proposed.due_date ?? "",
    campaign_id: p.proposed.campaign_id ?? "",
    priority: p.proposed.priority ?? "medium",
  });
  const [status, setStatus] = useState(p.status ?? "proposed");
  const [taskId, setTaskId] = useState<number | null>(p.task_id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = v.title.trim() && v.owner_id && v.due_date;

  async function decide(decision: "confirm" | "reject") {
    if (busy) return; // ignore double clicks (the server is idempotent too)
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/ai-actions/${p.action_id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(decision === "confirm" ? { decision, task: { ...v, campaign_id: v.campaign_id || null, status: "todo" } } : { decision }),
    });
    const j = await res.json().catch(() => ({ ok: false, error: "Request failed" }));
    setBusy(false);
    if (!j.ok) {
      setError(j.error + (j.fieldErrors ? `: ${Object.values(j.fieldErrors).join(", ")}` : ""));
      return;
    }
    if (decision === "confirm") {
      setStatus("confirmed");
      setTaskId(j.task_id);
    } else {
      setStatus("rejected");
      onAfterDecision("I rejected the proposed task.");
    }
  }

  if (status === "confirmed") {
    return (
      <div className="flex items-center gap-2 rounded-md border border-emerald-600 p-2 text-xs">
        <CheckIcon className="size-4 text-emerald-700" aria-hidden />
        Task #{taskId} created and tracked in Manage.{" "}
        <Link href="/manage?tab=tasks" className="ml-auto inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ring-foreground/15 transition hover:bg-foreground/5">
          View tasks
        </Link>
      </div>
    );
  }
  if (status === "rejected") {
    return (
      <p className="flex items-center gap-2 rounded-md border p-2 text-xs text-muted-foreground">
        <XIcon className="size-4" aria-hidden /> Proposal rejected. No task was created.
      </p>
    );
  }
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <div className="space-y-2 rounded-md border-2 border-amber-500 bg-background p-3" role="group" aria-label="Proposed task awaiting confirmation">
      <p className="flex items-center gap-2 text-xs font-medium">
        <Badge variant="outline" className="border-amber-500">
          Needs your confirmation
        </Badge>
        Proposed task (not created yet)
      </p>
      <label className="block text-xs">
        Title
        <input value={v.title} onChange={set("title")} maxLength={200} className={`${inputCls} mt-0.5`} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs">
          Owner *
          <select value={v.owner_id} onChange={set("owner_id")} className={`${inputCls} mt-0.5`} aria-invalid={!v.owner_id}>
            <option value="">Choose…</option>
            {meta.team.map((t) => (
              <option key={t.owner_id} value={t.owner_id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          Due date *
          <input type="date" value={v.due_date} onChange={set("due_date")} className={`${inputCls} mt-0.5`} aria-invalid={!v.due_date} />
        </label>
        <label className="block text-xs">
          Campaign
          <select value={v.campaign_id} onChange={set("campaign_id")} className={`${inputCls} mt-0.5`}>
            <option value="">None</option>
            {meta.campaigns.map((c) => (
              <option key={c.campaign_id} value={c.campaign_id}>
                {c.campaign_name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs">
          Priority
          <select value={v.priority} onChange={set("priority")} className={`${inputCls} mt-0.5`}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
        </label>
      </div>
      <label className="block text-xs">
        Description (with the evidence)
        <textarea value={v.description} onChange={set("description")} maxLength={4000} rows={4} className={`${inputCls} mt-0.5 h-auto py-1`} />
      </label>
      {!ready && <p className="text-xs text-amber-800 dark:text-amber-300">Fill in the owner and due date to enable Confirm.</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decide("confirm")} disabled={!ready || busy}>
          {busy ? "Saving…" : "Confirm and create task"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => decide("reject")} disabled={busy}>
          Reject
        </Button>
      </div>
    </div>
  );
}
