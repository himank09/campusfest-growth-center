"use client";

import { useMemo, useState } from "react";
import { AlertCircleIcon, BotIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createTaskAction, deleteTaskAction, updateTaskAction } from "@/app/actions";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/writes/schemas";
import { ConfirmButton, ConflictNotice, Field, inputCls, useWrite } from "./form-kit";

export type Task = {
  id: number;
  title: string;
  description: string | null;
  campaign_id: string | null;
  owner_id: string;
  due_date: string;
  status: (typeof TASK_STATUSES)[number];
  priority: (typeof TASK_PRIORITIES)[number];
  source: "manual" | "ai";
  linked_insight: unknown;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
type Opt = { id: string; name: string };

const STATUS_LABEL: Record<string, string> = { todo: "To do", in_progress: "In progress", blocked: "Blocked", done: "Done" };

export function TasksPanel({
  tasks,
  team,
  campaigns,
  today,
  prefill,
}: {
  tasks: Task[];
  team: Opt[];
  campaigns: Opt[];
  today: string;
  prefill?: Partial<Task> | null;
}) {
  const [view, setView] = useState<"list" | "board">("list");
  const [f, setF] = useState({ owner: "", campaign: "", status: "", overdue: false });
  const [editing, setEditing] = useState<number | "new" | null>(prefill ? "new" : null);
  const owner = (id: string) => team.find((t) => t.id === id)?.name ?? id;
  const campaign = (id: string | null) => (id ? (campaigns.find((c) => c.id === id)?.name ?? id) : "—");
  const isOverdue = (t: Task) => t.status !== "done" && t.due_date < today;

  const filtered = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            (!f.owner || t.owner_id === f.owner) &&
            (!f.campaign || t.campaign_id === f.campaign) &&
            (!f.status || t.status === f.status) &&
            (!f.overdue || isOverdue(t)),
        )
        .sort((a, b) => a.due_date.localeCompare(b.due_date) || a.id - b.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, f, today],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Owner" name="f-owner">
          <select id="f-owner" className={inputCls} value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>
            <option value="">All owners</option>
            {team.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Campaign" name="f-campaign">
          <select id="f-campaign" className={inputCls} value={f.campaign} onChange={(e) => setF({ ...f, campaign: e.target.value })}>
            <option value="">All campaigns</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" name="f-status">
          <select id="f-status" className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex h-8 items-center gap-2 text-sm">
          <input type="checkbox" checked={f.overdue} onChange={(e) => setF({ ...f, overdue: e.target.checked })} />
          Overdue only
        </label>
        <div className="ml-auto flex gap-2" role="group" aria-label="View">
          <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => setView("list")} aria-pressed={view === "list"}>
            List
          </Button>
          <Button size="sm" variant={view === "board" ? "default" : "outline"} onClick={() => setView("board")} aria-pressed={view === "board"}>
            Board
          </Button>
          <Button size="sm" onClick={() => setEditing("new")}>
            New task
          </Button>
        </div>
      </div>

      {editing === "new" && (
        <TaskForm team={team} campaigns={campaigns} initial={prefill ?? undefined} onDone={() => setEditing(null)} />
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} of {tasks.length} tasks · sorted by due date · today is {today} (IST)
      </p>

      {view === "list" ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Task</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Campaign</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((t) =>
              editing === t.id ? (
                <TableRow key={t.id}>
                  <TableCell colSpan={7}>
                    <TaskForm team={team} campaigns={campaigns} task={t} onDone={() => setEditing(null)} />
                  </TableCell>
                </TableRow>
              ) : (
                <TaskRow key={t.id} t={t} owner={owner(t.owner_id)} campaign={campaign(t.campaign_id)} overdue={isOverdue(t)} onEdit={() => setEditing(t.id)} />
              ),
            )}
            {!filtered.length && (
              <TableRow>
                <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                  No tasks match. Create one with &quot;New task&quot;, or from a recommendation on the Decide page.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((s) => (
            <Card key={s} className="bg-muted/30">
              <CardHeader>
                <CardTitle className="text-sm">
                  {STATUS_LABEL[s]} ({filtered.filter((t) => t.status === s).length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {filtered
                  .filter((t) => t.status === s)
                  .map((t) => (
                    <BoardCard key={t.id} t={t} owner={owner(t.owner_id)} campaign={campaign(t.campaign_id)} overdue={isOverdue(t)} />
                  ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function OverdueBadge() {
  return (
    <Badge variant="destructive" className="gap-1">
      <AlertCircleIcon className="size-3" aria-hidden /> Overdue
    </Badge>
  );
}

function TaskRow({ t, owner, campaign, overdue, onEdit }: { t: Task; owner: string; campaign: string; overdue: boolean; onEdit: () => void }) {
  const { run, pending } = useWrite();
  return (
    <TableRow data-task-id={t.id}>
      <TableCell className="max-w-sm whitespace-normal">
        <span className="font-medium">{t.title}</span>
        {t.source === "ai" && (
          <Badge variant="secondary" className="ml-2 gap-1">
            <BotIcon className="size-3" aria-hidden /> AI
          </Badge>
        )}
        {t.description && <span className="block text-xs text-muted-foreground">{t.description}</span>}
      </TableCell>
      <TableCell>{owner}</TableCell>
      <TableCell>{campaign}</TableCell>
      <TableCell className={overdue ? "text-destructive" : ""}>
        <span className="tabular-nums">{t.due_date}</span> {overdue && <OverdueBadge />}
      </TableCell>
      <TableCell>
        <select
          aria-label={`Status of ${t.title}`}
          className={inputCls}
          value={t.status}
          disabled={pending}
          onChange={(e) => run(() => updateTaskAction(String(t.id), { status: e.target.value }), "Status updated")}
        >
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </TableCell>
      <TableCell className="capitalize">{t.priority}</TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="outline" onClick={onEdit}>
            Edit
          </Button>
          <ConfirmButton label="Delete" onConfirm={() => run(() => deleteTaskAction(String(t.id)), "Task deleted")} disabled={pending} />
        </div>
      </TableCell>
    </TableRow>
  );
}

function BoardCard({ t, owner, campaign, overdue }: { t: Task; owner: string; campaign: string; overdue: boolean }) {
  const { run, pending } = useWrite();
  return (
    <div className="rounded-md border bg-background p-2 text-sm shadow-xs">
      <p className="font-medium">
        {t.title} {t.source === "ai" && <Badge variant="secondary">AI</Badge>}
      </p>
      <p className="text-xs text-muted-foreground">
        {owner} · {campaign}
      </p>
      <p className={`text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
        Due {t.due_date} {overdue && <OverdueBadge />}
      </p>
      <label className="mt-1 block text-xs">
        <span className="sr-only">Move {t.title} to</span>
        <select
          className={inputCls}
          value={t.status}
          disabled={pending}
          onChange={(e) => run(() => updateTaskAction(String(t.id), { status: e.target.value }), "Moved")}
        >
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              Move to: {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function TaskForm({
  team,
  campaigns,
  task,
  initial,
  onDone,
}: {
  team: Opt[];
  campaigns: Opt[];
  task?: Task;
  initial?: Partial<Task>;
  onDone: () => void;
}) {
  const start = task ?? initial ?? {};
  const [v, setV] = useState({
    title: start.title ?? "",
    description: start.description ?? "",
    campaign_id: start.campaign_id ?? "",
    owner_id: start.owner_id ?? "",
    due_date: start.due_date ?? "",
    status: start.status ?? "todo",
    priority: start.priority ?? "medium",
  });
  const { run, pending, errors, conflict, setConflict } = useWrite();
  const payload = { ...v, campaign_id: v.campaign_id || null, description: v.description || null };
  const save = (force = false) =>
    task
      ? run(() => updateTaskAction(String(task.id), payload, { expectedUpdatedAt: task.updated_at, force }), "Task saved", onDone)
      : run(() => createTaskAction(payload), "Task created", onDone);

  const bind = (k: keyof typeof v) => ({
    id: `task-${k}`,
    value: v[k],
    "aria-invalid": Boolean(errors[k]),
    "aria-describedby": errors[k] ? `task-${k}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }),
  });

  return (
    <form
      className="grid gap-3 rounded-lg border p-3 md:grid-cols-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Field label="Title *" name="task-title" error={errors.title} className="md:col-span-3">
        <input {...bind("title")} className={inputCls} maxLength={200} required />
      </Field>
      <Field label="Owner *" name="task-owner_id" error={errors.owner_id}>
        <select {...bind("owner_id")} className={inputCls} required>
          <option value="">Choose…</option>
          {team.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Due date *" name="task-due_date" error={errors.due_date} hint="Past dates allowed (flagged)">
        <input type="date" {...bind("due_date")} className={inputCls} required />
      </Field>
      <Field label="Campaign" name="task-campaign_id" error={errors.campaign_id}>
        <select {...bind("campaign_id")} className={inputCls}>
          <option value="">None</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Description" name="task-description" error={errors.description} className="md:col-span-4">
        <textarea {...bind("description")} className={`${inputCls} h-16 py-1`} maxLength={4000} />
      </Field>
      <Field label="Status" name="task-status">
        <select {...bind("status")} className={inputCls}>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Priority" name="task-priority">
        <select {...bind("priority")} className={inputCls}>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </Field>
      {conflict && (
        <div className="md:col-span-6">
          <ConflictNotice current={conflict} onForce={() => save(true)} onReload={() => { setConflict(null); onDone(); }} />
        </div>
      )}
      <div className="flex gap-2 md:col-span-6">
        <Button type="submit" size="sm" disabled={pending || !v.owner_id || !v.due_date || !v.title.trim()}>
          {pending ? "Saving…" : task ? "Save task" : "Create task"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
