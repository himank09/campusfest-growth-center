"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  createCampaignAction,
  deleteCampaignAction,
  setCampaignArchivedAction,
  updateCampaignAction,
} from "@/app/actions";
import { formatINR } from "@/lib/format";
import { CAMPAIGN_STATUSES } from "@/lib/writes/schemas";
import { ConfirmButton, ConflictNotice, Field, inputCls, useWrite } from "./form-kit";

export type CampaignRecord = {
  campaign_id: string;
  campaign_name: string;
  channel: string;
  target_audience: string | null;
  objective: string | null;
  owner_id: string;
  planned_start_at: string | null;
  planned_end_at: string | null;
  status: string;
  planned_budget_inr: number | null;
  archived_at: string | null;
  origin: string;
  updated_at: string;
};
type Opt = { id: string; name: string };

export function CampaignsPanel({ campaigns, team }: { campaigns: CampaignRecord[]; team: Opt[] }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const owner = (id: string) => team.find((t) => t.id === id)?.name ?? id;
  return (
    <div className="space-y-4">
      <div className="flex justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Planned dates, objective and audience describe intent only, not outcomes. Archiving keeps all data but removes the
          campaign from comparisons.
        </p>
        <Button size="sm" onClick={() => setEditing("new")}>
          New campaign
        </Button>
      </div>
      {editing === "new" && <CampaignForm team={team} onDone={() => setEditing(null)} />}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Campaign</TableHead>
            <TableHead>Channel</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Planned dates</TableHead>
            <TableHead className="text-right">Planned budget</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((c) =>
            editing === c.campaign_id ? (
              <TableRow key={c.campaign_id}>
                <TableCell colSpan={7}>
                  <CampaignForm team={team} campaign={c} onDone={() => setEditing(null)} />
                </TableCell>
              </TableRow>
            ) : (
              <CampaignRow key={c.campaign_id} c={c} owner={owner(c.owner_id)} onEdit={() => setEditing(c.campaign_id)} />
            ),
          )}
        </TableBody>
      </Table>
    </div>
  );
}

function CampaignRow({ c, owner, onEdit }: { c: CampaignRecord; owner: string; onEdit: () => void }) {
  const { run, pending } = useWrite();
  return (
    <TableRow className={c.archived_at ? "opacity-60" : ""}>
      <TableCell className="whitespace-normal">
        <Link href={`/campaigns/${c.campaign_id}`} className="font-medium hover:underline">
          {c.campaign_name}
        </Link>{" "}
        <span className="text-xs text-muted-foreground">{c.campaign_id}</span>
        {c.archived_at && (
          <Badge variant="outline" className="ml-2">
            Archived
          </Badge>
        )}
        {c.origin === "app" && (
          <Badge variant="secondary" className="ml-2">
            Added in app
          </Badge>
        )}
      </TableCell>
      <TableCell>{c.channel}</TableCell>
      <TableCell>{owner}</TableCell>
      <TableCell className="capitalize">{c.status}</TableCell>
      <TableCell className="text-xs tabular-nums">
        {c.planned_start_at?.slice(0, 10) ?? "—"} → {c.planned_end_at?.slice(0, 10) ?? "—"}
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatINR(c.planned_budget_inr)}</TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="outline" onClick={onEdit}>
            Edit
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => setCampaignArchivedAction(c.campaign_id, !c.archived_at), c.archived_at ? "Restored" : "Archived")}
          >
            {c.archived_at ? "Unarchive" : "Archive"}
          </Button>
          <ConfirmButton label="Delete" onConfirm={() => run(() => deleteCampaignAction(c.campaign_id), "Campaign deleted")} disabled={pending} />
        </div>
      </TableCell>
    </TableRow>
  );
}

function CampaignForm({ team, campaign, onDone }: { team: Opt[]; campaign?: CampaignRecord; onDone: () => void }) {
  const [v, setV] = useState({
    campaign_name: campaign?.campaign_name ?? "",
    channel: campaign?.channel ?? "",
    owner_id: campaign?.owner_id ?? "",
    status: campaign?.status ?? "planned",
    target_audience: campaign?.target_audience ?? "",
    objective: campaign?.objective ?? "",
    planned_start_at: campaign?.planned_start_at?.slice(0, 10) ?? "",
    planned_end_at: campaign?.planned_end_at?.slice(0, 10) ?? "",
    planned_budget_inr: campaign?.planned_budget_inr?.toString() ?? "",
  });
  const { run, pending, errors, conflict, setConflict } = useWrite();
  const payload = {
    ...v,
    planned_start_at: v.planned_start_at || null,
    planned_end_at: v.planned_end_at || null,
    planned_budget_inr: v.planned_budget_inr === "" ? null : v.planned_budget_inr,
  };
  const save = (force = false) =>
    campaign
      ? run(() => updateCampaignAction(campaign.campaign_id, payload, { expectedUpdatedAt: campaign.updated_at, force }), "Campaign saved", onDone)
      : run(() => createCampaignAction(payload), "Campaign created", onDone);
  const bind = (k: keyof typeof v) => ({
    id: `c-${k}`,
    value: v[k],
    "aria-invalid": Boolean(errors[k]),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }),
  });
  return (
    <form className="grid gap-3 rounded-lg border p-3 md:grid-cols-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Field label="Name *" name="c-campaign_name" error={errors.campaign_name}>
        <input {...bind("campaign_name")} className={inputCls} maxLength={100} required />
      </Field>
      <Field label="Channel *" name="c-channel" error={errors.channel}>
        <input {...bind("channel")} className={inputCls} maxLength={50} required />
      </Field>
      <Field label="Owner *" name="c-owner_id" error={errors.owner_id}>
        <select {...bind("owner_id")} className={inputCls} required>
          <option value="">Choose…</option>
          {team.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Status" name="c-status">
        <select {...bind("status")} className={inputCls}>
          {CAMPAIGN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Target audience (intent)" name="c-target_audience" error={errors.target_audience} className="md:col-span-2">
        <input {...bind("target_audience")} className={inputCls} maxLength={500} />
      </Field>
      <Field label="Objective (intent)" name="c-objective" error={errors.objective} className="md:col-span-2">
        <input {...bind("objective")} className={inputCls} maxLength={500} />
      </Field>
      <Field label="Planned start" name="c-planned_start_at" error={errors.planned_start_at}>
        <input type="date" {...bind("planned_start_at")} className={inputCls} />
      </Field>
      <Field label="Planned end" name="c-planned_end_at" error={errors.planned_end_at}>
        <input type="date" {...bind("planned_end_at")} className={inputCls} />
      </Field>
      <Field label="Planned budget (₹)" name="c-planned_budget_inr" error={errors.planned_budget_inr} hint="Optional, whole rupees">
        <input type="number" min={0} step={1} {...bind("planned_budget_inr")} className={inputCls} />
      </Field>
      {conflict && (
        <div className="md:col-span-4">
          <ConflictNotice current={conflict} onForce={() => save(true)} onReload={() => { setConflict(null); onDone(); }} />
        </div>
      )}
      <div className="flex items-end gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : campaign ? "Save" : "Create"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
