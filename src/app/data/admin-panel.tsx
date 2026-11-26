"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { resetToOriginalAction } from "@/app/actions";
import { inputCls, useWrite } from "@/components/manage/form-kit";

const TABLES = ["campaigns", "daily_marketing", "people", "interactions", "registrations", "registration_history", "checkins", "targets", "tasks", "assumptions", "change_log"];

export function ExportLinks() {
  return (
    <ul className="flex flex-wrap gap-2">
      {TABLES.map((t) => (
        <li key={t}>
          <a href={`/api/export/${t}`} download className="inline-block rounded-md border px-2 py-1 font-mono text-xs hover:bg-muted">
            {t}.csv
          </a>
        </li>
      ))}
    </ul>
  );
}

/** "Reset to original data", with a double confirmation (open the panel, then type RESET). */
export function ResetPanel() {
  const [open, setOpen] = useState(false);
  const [deleteTasks, setDeleteTasks] = useState(false);
  const [typed, setTyped] = useState("");
  const { run, pending } = useWrite();
  if (!open) {
    return (
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Reset to original data…
      </Button>
    );
  }
  return (
    <form
      className="space-y-3 rounded-lg border border-destructive p-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => resetToOriginalAction(!deleteTasks, typed), "Working tables rebuilt from the original data", () => {
          setOpen(false);
          setTyped("");
        });
      }}
    >
      <p className="text-sm">
        This rebuilds every working table (campaigns, daily metrics, people, registrations, status history, check-ins,
        targets) from the untouched raw copy of the spreadsheet. All edits to those tables are lost; campaigns added in the
        app are removed. Assumptions and decision rules are kept. The reset is recorded in the change log.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={deleteTasks} onChange={(e) => setDeleteTasks(e.target.checked)} />
        Also delete all tasks and AI proposals (by default tasks are kept)
      </label>
      <label className="block text-sm">
        Type <strong>RESET</strong> to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} className={`${inputCls} mt-1 max-w-40`} autoComplete="off" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" variant="destructive" disabled={pending || typed !== "RESET"}>
          {pending ? "Resetting…" : "Reset now"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
