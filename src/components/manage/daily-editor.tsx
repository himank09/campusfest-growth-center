"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createDailyAction, deleteDailyAction, updateDailyAction } from "@/app/actions";
import { formatIndianNumber, formatINR } from "@/lib/format";
import { ConfirmButton, ConflictNotice, inputCls, useWrite } from "./form-kit";

export type DailyRecord = {
  activity_id: string;
  campaign_id: string;
  activity_date: string;
  impressions: number;
  clicks: number;
  reported_reach: number;
  landing_page_sessions: number;
  registration_starts: number;
  marketing_spend_inr: number;
  platform: string | null;
  origin: string;
  updated_at: string;
};

const NUM_FIELDS = [
  ["impressions", "Impressions"],
  ["clicks", "Clicks"],
  ["reported_reach", "Reach (daily)"],
  ["landing_page_sessions", "Sessions"],
  ["registration_starts", "Reg. starts"],
  ["marketing_spend_inr", "Spend ₹ (net)"],
] as const;
type NumKey = (typeof NUM_FIELDS)[number][0];

/**
 * Editable daily-metrics grid for one campaign. Counts must be ≥ 0; spend may be negative
 * (vendor credit). Clicks above impressions are allowed but warned about.
 */
export function DailyEditor({ campaignId, rows }: { campaignId: string; rows: DailyRecord[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex justify-between">
        <p className="text-xs text-muted-foreground">
          Anonymous daily event counts, not people. Spend is net (debits − credits); negative = vendor credit.
        </p>
        <Button size="sm" onClick={() => setAdding(true)}>
          Add day
        </Button>
      </div>
      <div className="max-h-[32rem] overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              {NUM_FIELDS.map(([, l]) => (
                <TableHead key={l} className="text-right">
                  {l}
                </TableHead>
              ))}
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {adding && <DailyFormRow campaignId={campaignId} onDone={() => setAdding(false)} />}
            {rows.map((r) =>
              editing === r.activity_id ? (
                <DailyFormRow key={r.activity_id} campaignId={campaignId} row={r} onDone={() => setEditing(null)} />
              ) : (
                <DailyRow key={r.activity_id} r={r} onEdit={() => setEditing(r.activity_id)} />
              ),
            )}
            {!rows.length && !adding && (
              <TableRow>
                <TableCell colSpan={8} className="py-6 text-center text-muted-foreground">
                  No daily rows yet. Use &quot;Add day&quot;.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function DailyRow({ r, onEdit }: { r: DailyRecord; onEdit: () => void }) {
  const { run, pending } = useWrite();
  return (
    <TableRow>
      <TableCell className="tabular-nums">
        {r.activity_date}
        {r.origin === "app" && (
          <Badge variant="secondary" className="ml-1">
            app
          </Badge>
        )}
      </TableCell>
      {NUM_FIELDS.map(([k]) => (
        <TableCell key={k} className={`text-right tabular-nums ${k === "marketing_spend_inr" && r[k] < 0 ? "text-destructive" : ""}`}>
          {k === "marketing_spend_inr" ? formatINR(r[k]) : formatIndianNumber(r[k])}
          {k === "marketing_spend_inr" && r[k] < 0 && <span className="sr-only"> (credit)</span>}
        </TableCell>
      ))}
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="outline" onClick={onEdit}>
            Edit
          </Button>
          <ConfirmButton label="Delete" onConfirm={() => run(() => deleteDailyAction(r.activity_id), "Row deleted")} disabled={pending} />
        </div>
      </TableCell>
    </TableRow>
  );
}

function DailyFormRow({ campaignId, row, onDone }: { campaignId: string; row?: DailyRecord; onDone: () => void }) {
  const [date, setDate] = useState(row?.activity_date ?? "");
  const [vals, setVals] = useState<Record<NumKey, string>>(
    Object.fromEntries(NUM_FIELDS.map(([k]) => [k, row ? String(row[k]) : "0"])) as Record<NumKey, string>,
  );
  const { run, pending, errors, conflict, setConflict } = useWrite();
  const save = (force = false) =>
    row
      ? run(() => updateDailyAction(row.activity_id, { activity_date: date, ...vals }, { expectedUpdatedAt: row.updated_at, force }), "Row saved", onDone)
      : run(() => createDailyAction({ campaign_id: campaignId, activity_date: date, ...vals }), "Row added", onDone);
  return (
    <>
      <TableRow className="bg-muted/40">
        <TableCell>
          <label className="sr-only" htmlFor={`d-date-${row?.activity_id ?? "new"}`}>
            Date
          </label>
          <input
            id={`d-date-${row?.activity_id ?? "new"}`}
            type="date"
            className={inputCls}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={Boolean(errors.activity_date)}
          />
          {errors.activity_date && <p className="text-xs text-destructive">{errors.activity_date}</p>}
        </TableCell>
        {NUM_FIELDS.map(([k, label]) => (
          <TableCell key={k}>
            <input
              type="number"
              step={1}
              min={k === "marketing_spend_inr" ? undefined : 0}
              aria-label={label}
              className={`${inputCls} w-24 text-right`}
              value={vals[k]}
              aria-invalid={Boolean(errors[k])}
              onChange={(e) => setVals({ ...vals, [k]: e.target.value })}
            />
            {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
          </TableCell>
        ))}
        <TableCell className="text-right">
          <div className="flex justify-end gap-1">
            <Button size="sm" disabled={pending || !date} onClick={() => save()}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button size="sm" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          </div>
        </TableCell>
      </TableRow>
      {conflict && (
        <TableRow>
          <TableCell colSpan={8}>
            <ConflictNotice current={conflict} onForce={() => save(true)} onReload={() => { setConflict(null); onDone(); }} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
