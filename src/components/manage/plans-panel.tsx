"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  addStatusVersionAction,
  createTargetAction,
  deleteStatusVersionAction,
  deleteTargetAction,
  restoreDefaultAssumptionsAction,
  updateAssumptionAction,
} from "@/app/actions";
import { formatIndianNumber, formatINR, formatPercent } from "@/lib/format";
import { REG_STATUSES } from "@/lib/writes/schemas";
import { ConfirmButton, Field, inputCls, useWrite } from "./form-kit";

const istTime = (ts: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(ts));

// ─────────────────────────────── TARGETS ───────────────────────────────

export type TargetRecord = {
  id: number;
  effective_at: string;
  target_version: string;
  identified_external_people_goal: number;
  registration_goal: number;
  unique_external_visitors_goal: number;
  marketing_budget_inr: number;
  origin: string;
  created_by: string | null;
};

export function TargetsPanel({ targets }: { targets: TargetRecord[] }) {
  const { run, pending, errors } = useWrite();
  const last = targets.at(-1);
  const [v, setV] = useState({
    effective_at: "",
    target_version: "",
    identified_external_people_goal: String(last?.identified_external_people_goal ?? ""),
    registration_goal: String(last?.registration_goal ?? ""),
    unique_external_visitors_goal: String(last?.unique_external_visitors_goal ?? ""),
    marketing_budget_inr: String(last?.marketing_budget_inr ?? ""),
  });
  const bind = (k: keyof typeof v) => ({
    id: `t-${k}`,
    value: v[k],
    "aria-invalid": Boolean(errors[k]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }),
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Targets are versioned: every snapshot uses the latest version whose effective time is at or before it. Adding a
        version changes attainment only from its effective time onward.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Effective from (IST)</TableHead>
            <TableHead>Version</TableHead>
            <TableHead className="text-right">Identified</TableHead>
            <TableHead className="text-right">Registrations</TableHead>
            <TableHead className="text-right">Visitors</TableHead>
            <TableHead className="text-right">Budget</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {targets.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="tabular-nums">{istTime(t.effective_at)}</TableCell>
              <TableCell>
                {t.target_version}{" "}
                {t.origin === "app" && <Badge variant="secondary">added by {t.created_by ?? "app"}</Badge>}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatIndianNumber(t.identified_external_people_goal)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatIndianNumber(t.registration_goal)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatIndianNumber(t.unique_external_visitors_goal)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatINR(t.marketing_budget_inr)}</TableCell>
              <TableCell className="text-right">
                {t.origin === "app" && (
                  <ConfirmButton label="Delete" onConfirm={() => run(() => deleteTargetAction(String(t.id)), "Version deleted")} disabled={pending} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <form
        className="grid gap-3 rounded-lg border p-3 md:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => createTargetAction(v), "Target version added");
        }}
      >
        <p className="text-sm font-medium md:col-span-6">Add a target version</p>
        <Field label="Effective from (IST) *" name="t-effective_at" error={errors.effective_at}>
          <input type="datetime-local" {...bind("effective_at")} className={inputCls} required />
        </Field>
        <Field label="Version name *" name="t-target_version" error={errors.target_version}>
          <input {...bind("target_version")} className={inputCls} maxLength={100} required />
        </Field>
        <Field label="Identified goal" name="t-identified_external_people_goal" error={errors.identified_external_people_goal}>
          <input type="number" min={0} {...bind("identified_external_people_goal")} className={inputCls} required />
        </Field>
        <Field label="Registration goal" name="t-registration_goal" error={errors.registration_goal}>
          <input type="number" min={0} {...bind("registration_goal")} className={inputCls} required />
        </Field>
        <Field label="Visitor goal" name="t-unique_external_visitors_goal" error={errors.unique_external_visitors_goal}>
          <input type="number" min={0} {...bind("unique_external_visitors_goal")} className={inputCls} required />
        </Field>
        <Field label="Budget (₹)" name="t-marketing_budget_inr" error={errors.marketing_budget_inr}>
          <input type="number" min={0} {...bind("marketing_budget_inr")} className={inputCls} required />
        </Field>
        <div className="md:col-span-6">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Saving…" : "Add version"}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ─────────────────────────────── ASSUMPTIONS ───────────────────────────────

export type AssumptionRecord = {
  key: string;
  value: number;
  unit: string | null;
  description: string;
  source: string | null;
  updated_by: string | null;
  updated_at: string;
};

export function AssumptionsPanel({ assumptions }: { assumptions: AssumptionRecord[] }) {
  const { run, pending } = useWrite();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          <Badge variant="outline" className="mr-1 border-amber-500">
            Assumption
          </Badge>
          Planning inputs, not observed outcomes. Ratios are 0–1 (0.75 = 75%). Used by the projection and the pace curve.
        </p>
        <ConfirmButton
          label="Restore defaults from data"
          confirmLabel="Yes, restore"
          onConfirm={() => run(() => restoreDefaultAssumptionsAction(), "Defaults restored")}
          disabled={pending}
        />
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Assumption</TableHead>
            <TableHead className="w-40">Value</TableHead>
            <TableHead>Source</TableHead>
            <TableHead>Last changed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assumptions.map((a) => (
            <AssumptionRow key={a.key} a={a} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AssumptionRow({ a }: { a: AssumptionRecord }) {
  const [value, setValue] = useState(String(a.value));
  const { run, pending, errors } = useWrite();
  const dirty = Number(value) !== Number(a.value);
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <span className="font-mono text-xs">{a.key}</span>
        <span className="block text-xs text-muted-foreground">{a.description}</span>
      </TableCell>
      <TableCell>
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => updateAssumptionAction({ key: a.key, value }), "Assumption saved");
          }}
        >
          <input
            aria-label={`Value of ${a.key}`}
            type="number"
            step="any"
            min={a.unit === "ratio" ? 0 : undefined}
            max={a.unit === "ratio" ? 1 : undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`${inputCls} w-24 text-right`}
            aria-invalid={Boolean(errors.value)}
          />
          {dirty && (
            <Button size="sm" type="submit" disabled={pending}>
              Save
            </Button>
          )}
        </form>
        {a.unit === "ratio" && <span className="text-xs text-muted-foreground">= {formatPercent(Number(value))}</span>}
        {errors.value && <p className="text-xs text-destructive">{errors.value}</p>}
      </TableCell>
      <TableCell className="whitespace-normal text-xs text-muted-foreground">{a.source}</TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {a.updated_by ?? "—"}
        <span className="block">{istTime(a.updated_at)}</span>
      </TableCell>
    </TableRow>
  );
}

// ─────────────────────────────── REGISTRATION STATUS ───────────────────────────────

export type RegistrationLookup = {
  registration: { registration_id: string; person_id: string; person_name: string; person_type: string; campaign_id: string | null; registered_at: string };
  history: { history_id: string; effective_at: string; status: string; origin: string }[];
} | null;

export function RegistrationPanel({ found, query }: { found: RegistrationLookup; query: string }) {
  const { run, pending, errors } = useWrite();
  const [status, setStatus] = useState<string>("cancelled");
  const [when, setWhen] = useState("");
  return (
    <div className="space-y-4">
      <form method="get" className="flex items-end gap-2">
        <input type="hidden" name="tab" value="registrations" />
        <Field label="Registration ID (e.g. R0001)" name="reg">
          <input id="reg" name="reg" defaultValue={query} className={inputCls} maxLength={40} />
        </Field>
        <Button type="submit" size="sm">
          Look up
        </Button>
      </form>
      {query && !found && <p className="text-sm text-destructive">No registration {query}.</p>}
      {found && (
        <div className="space-y-3">
          <p className="text-sm">
            <strong>{found.registration.registration_id}</strong> · person {found.registration.person_id} ({found.registration.person_type}) ·
            campaign {found.registration.campaign_id ?? "—"} · registered {istTime(found.registration.registered_at)}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Effective (IST)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Version</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {found.history.map((h) => (
                <TableRow key={h.history_id}>
                  <TableCell>{istTime(h.effective_at)}</TableCell>
                  <TableCell className="capitalize">{h.status}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {h.history_id} {h.origin === "app" && <Badge variant="secondary">app</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    {h.origin === "app" && (
                      <ConfirmButton label="Remove" onConfirm={() => run(() => deleteStatusVersionAction(h.history_id), "Version removed")} disabled={pending} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <form
            className="flex flex-wrap items-end gap-3 rounded-lg border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => addStatusVersionAction({ registration_id: found.registration.registration_id, status, effective_at: when }),
                "Status version added",
              );
            }}
          >
            <p className="w-full text-sm font-medium">Add a status version (history is kept; snapshots after this time use it)</p>
            <Field label="New status" name="r-status">
              <select id="r-status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                {REG_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Effective from (IST) *" name="r-when" error={errors.effective_at}>
              <input id="r-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputCls} required />
            </Field>
            <Button type="submit" size="sm" disabled={pending || !when}>
              Add version
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
