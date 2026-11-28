"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangleIcon, BanIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { AssumptionBadge } from "@/components/metrics-ui";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { inputCls } from "@/components/manage/form-kit";
import { formatINR, formatIndianNumber } from "@/lib/format";
import { buildInitiatives, simulate, type DecisionContext, type Move, type SimCampaign } from "@/lib/metrics/decide";
import { istDatePlus, taskHref } from "@/lib/task-link";

/** Budget reallocation simulator: move ₹ between campaigns and see projected visitors. */
export function Simulator({
  campaigns,
  budget,
  spend,
  defaultDiminishing,
  initialMoves,
}: {
  campaigns: SimCampaign[];
  budget: number | null;
  spend: number;
  defaultDiminishing: number;
  initialMoves: Move[];
}) {
  const [moves, setMoves] = useState<Move[]>(initialMoves);
  const [d, setD] = useState(defaultDiminishing);
  const res = useMemo(() => simulate(campaigns, moves, { budget, diminishing: d }), [campaigns, moves, budget, d]);
  const name = (id: string) => (id === "UNALLOCATED" ? "Unallocated budget" : (campaigns.find((c) => c.campaign_id === id)?.campaign_name ?? id));
  const unused = budget !== null ? Math.max(0, budget - spend) : 0;

  const update = (i: number, patch: Partial<Move>) => setMoves(moves.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const maxFor = (from: string) => (from === "UNALLOCATED" ? Math.max(unused, 50000) : (campaigns.find((c) => c.campaign_id === from)?.spend ?? 0));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Budget {budget === null ? "—" : formatINR(budget)} · spent {formatINR(spend)} · unallocated {formatINR(unused)}. Each move is
        priced at the campaigns&apos; current ₹ per verified visitor. <AssumptionBadge />
      </p>
      <div className="space-y-3">
        {moves.map((m, i) => (
          <div key={i} className="grid items-end gap-3 rounded-lg border p-3 md:grid-cols-[1fr_1fr_2fr_auto]">
            <label className="text-xs font-medium">
              From
              <select className={`${inputCls} mt-1`} value={m.from} onChange={(e) => update(i, { from: e.target.value })}>
                <option value="UNALLOCATED">Unallocated budget</option>
                {campaigns.map((c) => (
                  <option key={c.campaign_id} value={c.campaign_id}>
                    {c.campaign_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              To
              <select className={`${inputCls} mt-1`} value={m.to} onChange={(e) => update(i, { to: e.target.value })}>
                {campaigns.map((c) => (
                  <option key={c.campaign_id} value={c.campaign_id}>
                    {c.campaign_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium">
              Amount: {formatINR(m.amount_inr)}
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1000, maxFor(m.from))}
                  step={1000}
                  value={m.amount_inr}
                  onChange={(e) => update(i, { amount_inr: Number(e.target.value) })}
                  className="w-full"
                  aria-label={`Amount for move ${i + 1}`}
                />
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={m.amount_inr}
                  onChange={(e) => update(i, { amount_inr: Math.max(0, Number(e.target.value) || 0) })}
                  className={`${inputCls} w-28 text-right`}
                  aria-label={`Amount in rupees for move ${i + 1}`}
                />
              </div>
            </label>
            <Button variant="ghost" size="sm" onClick={() => setMoves(moves.filter((_, j) => j !== i))} aria-label={`Remove move ${i + 1}`}>
              <Trash2Icon className="size-4" />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setMoves([...moves, { from: "UNALLOCATED", to: campaigns[0]?.campaign_id ?? "", amount_inr: 0 }])}
          >
            <PlusIcon className="size-4" /> Add move
          </Button>
          <label className="flex items-center gap-2 text-sm">
            Diminishing returns factor <AssumptionBadge />
            <input
              type="number"
              min={0}
              max={5}
              step={0.1}
              value={d}
              onChange={(e) => setD(Math.max(0, Number(e.target.value) || 0))}
              className={`${inputCls} w-20 text-right`}
            />
            <span className="text-xs text-muted-foreground">0 = linear (default in Manage → Assumptions)</span>
          </label>
        </div>
      </div>

      <div className={`rounded-lg border p-3 ${res.ok ? "" : "border-destructive"}`}>
        {res.blocked.map((b) => (
          <p key={b} role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
            <BanIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> Blocked: {b}
          </p>
        ))}
        {res.warnings.map((w) => (
          <p key={w} className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> {w}
          </p>
        ))}
        <p className="text-lg font-semibold">
          Projected change: {res.total_net_visitors >= 0 ? "+" : ""}
          {formatIndianNumber(res.total_net_visitors, 1)} verified visitors{" "}
          <span className="text-sm font-normal text-muted-foreground">
            (spend {formatINR(res.spend_before)} → {formatINR(res.spend_after)}
            {budget !== null ? ` of ${formatINR(budget)} budget` : ""})
          </span>
        </p>
        <ul className="mt-2 space-y-1 text-sm">
          {res.moves.map((m, i) => (
            <li key={i}>{m.explanation}</li>
          ))}
        </ul>
        <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
          {res.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        {res.moves.length > 0 && res.ok && (
          <Link
            className="mt-3 inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background transition hover:-translate-y-0.5 hover:bg-primary"
            href={taskHref({
              title: `Reallocate budget: ${res.moves.map((m) => `${formatINR(m.amount_inr)} ${name(m.from)} → ${name(m.to)}`).join("; ")}`.slice(0, 200),
              description: `Simulator projection: ${res.total_net_visitors >= 0 ? "+" : ""}${res.total_net_visitors} verified visitors. ${res.moves.map((m) => m.explanation).join(" ")} ${res.assumptions[0]}`,
              campaignId: res.moves[0]?.to,
              priority: "medium",
              due: istDatePlus(7),
            })}
          >
            + Task from this plan
          </Link>
        )}
      </div>
    </div>
  );
}

/** Ranked initiatives: expected visitors × confidence ÷ cost (₹ lakh). Amount and confidence are editable. */
export function PriorityList({
  ctx,
  campaigns,
  budget,
  spend,
  diminishing,
}: {
  ctx: DecisionContext;
  campaigns: SimCampaign[];
  budget: number | null;
  spend: number;
  diminishing: number;
}) {
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [conf, setConf] = useState<Record<string, number>>({});
  const items = useMemo(
    () => buildInitiatives(ctx, campaigns, { budget, spend, diminishing, amounts, confidence: conf }),
    [ctx, campaigns, budget, spend, diminishing, amounts, conf],
  );
  if (!items.length) return <p className="text-sm text-muted-foreground">No Scale, Change or Stop calls at this snapshot, so there is nothing to rank yet.</p>;
  return (
    <div className="space-y-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>#</TableHead>
            <TableHead>Initiative</TableHead>
            <TableHead className="text-right">Amount (₹)</TableHead>
            <TableHead className="text-right">Expected visitors</TableHead>
            <TableHead className="text-right">Confidence</TableHead>
            <TableHead className="text-right">Score</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((it, i) => (
            <TableRow key={it.id}>
              <TableCell>{i + 1}</TableCell>
              <TableCell className="max-w-md whitespace-normal">
                <span className="font-medium">{it.title}</span>
                <span className="block text-xs text-muted-foreground">{it.rationale}</span>
              </TableCell>
              <TableCell className="text-right">
                {it.cost_inr > 0 || it.id.startsWith("scale") || it.id.startsWith("move") ? (
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    aria-label={`Amount for ${it.title}`}
                    value={it.move.amount_inr}
                    onChange={(e) => setAmounts({ ...amounts, [it.id]: Math.max(0, Number(e.target.value) || 0) })}
                    className={`${inputCls} w-28 text-right`}
                  />
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell className="text-right tabular-nums">{it.expected_visitors ? `+${formatIndianNumber(it.expected_visitors, 1)}` : "not estimated"}</TableCell>
              <TableCell className="text-right">
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  aria-label={`Confidence for ${it.title}`}
                  value={it.confidence}
                  onChange={(e) => setConf({ ...conf, [it.id]: Math.min(1, Math.max(0, Number(e.target.value) || 0)) })}
                  className={`${inputCls} w-20 text-right`}
                />
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">{it.score ? it.score.toFixed(1) : "—"}</TableCell>
              <TableCell>
                <Link
                  className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background transition hover:-translate-y-0.5 hover:bg-primary"
                  href={taskHref({
                    title: it.title,
                    description: `${it.rationale} Expected: ${it.expected_visitors ? `+${it.expected_visitors} verified visitors (assumption: current ₹/visitor)` : "not estimated"}. Confidence ${it.confidence} (assumption).`,
                    campaignId: it.campaign_id,
                    ownerId: it.owner_id,
                    priority: i === 0 ? "high" : "medium",
                    due: istDatePlus(7),
                  })}
                  aria-label={`Create task: ${it.title}`}
                >
                  + Task
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">
        Score = expected visitors × confidence ÷ cost in ₹ lakh. Expected visitors come from the simulator (current ₹/visitor,
        an assumption); confidence is your judgement (default 0.7 for scaling a proven campaign, 0.6 for reallocations).
      </p>
    </div>
  );
}
