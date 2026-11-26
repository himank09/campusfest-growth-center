"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatIndianNumber, formatINR, formatPercent } from "@/lib/format";
import type { CampaignRow, CampaignTotals } from "@/lib/metrics/types";

type Col = {
  key: keyof CampaignRow & string;
  label: string;
  title?: string;
  fmt: (v: number | null) => string;
  ratio?: [keyof CampaignRow & string, keyof CampaignRow & string];
};

const n = (v: number | null) => formatIndianNumber(v);
const inr = (v: number | null) => formatINR(v);
const inr1 = (v: number | null) => formatINR(v, 1);
const pc = (v: number | null) => formatPercent(v);

const COLUMNS: Col[] = [
  { key: "spend", label: "Spend", fmt: inr, title: "Net spend to date, credits included" },
  { key: "share_of_spend", label: "Share of spend", fmt: pc },
  { key: "impressions", label: "Impr.", fmt: n, title: "Anonymous impression events" },
  { key: "clicks", label: "Clicks", fmt: n, title: "Anonymous click events" },
  { key: "ctr", label: "CTR", fmt: (v) => formatPercent(v, 2), ratio: ["clicks", "impressions"] },
  { key: "identified", label: "Identified", fmt: n },
  { key: "registered", label: "Registered", fmt: n },
  { key: "confirmed", label: "Confirmed", fmt: n },
  { key: "visitors", label: "Visitors", fmt: n, title: "Verified unique external visitors" },
  { key: "share_of_registered_visitors", label: "Share of reg. visitors", fmt: pc },
  { key: "show_up_rate", label: "Reg→Visit", fmt: pc, ratio: ["visitors_registered", "registered"], title: "Show-up rate" },
  { key: "cancel_rate", label: "Cancel rate", fmt: pc, ratio: ["cancelled", "registered"] },
  { key: "opt_out_rate", label: "Opt-out rate", fmt: pc, ratio: ["opt_outs", "emails_sent"] },
  { key: "cost_per_identified", label: "₹/identified", fmt: inr1 },
  { key: "cost_per_registration", label: "₹/registration", fmt: inr1 },
  { key: "cost_per_visitor", label: "₹/visitor", fmt: inr1 },
];

/** Sortable per-campaign table. The walk-in row and the totals row always stay at the bottom. */
export function CampaignTable({ rows, totals, date }: { rows: CampaignRow[]; totals: CampaignTotals; date: string }) {
  const [sort, setSort] = useState<{ key: Col["key"] | "campaign_name"; dir: 1 | -1 }>({ key: "cost_per_visitor", dir: 1 });
  const campaigns = useMemo(() => {
    const list = rows.filter((r) => !r.is_unattributed);
    return [...list].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      // nulls ("—") always last, whichever direction
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return (av < bv ? -1 : av > bv ? 1 : 0) * sort.dir;
    });
  }, [rows, sort]);
  const walkIn = rows.find((r) => r.is_unattributed);

  const header = (key: Col["key"] | "campaign_name", label: string, title?: string) => {
    const active = sort.key === key;
    return (
      <TableHead
        key={key}
        className={key === "campaign_name" ? "" : "text-right"}
        aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
      >
        <button
          type="button"
          title={title}
          onClick={() => setSort({ key, dir: active ? (sort.dir === 1 ? -1 : 1) : key === "campaign_name" ? 1 : -1 })}
          className="inline-flex items-center gap-0.5 whitespace-nowrap hover:underline"
        >
          {label}
          {active && (sort.dir === 1 ? <ArrowUpIcon className="size-3" aria-hidden /> : <ArrowDownIcon className="size-3" aria-hidden />)}
        </button>
      </TableHead>
    );
  };

  const cell = (r: CampaignRow | CampaignTotals, c: Col) => {
    const v = (r as Record<string, unknown>)[c.key] as number | null | undefined;
    const text = v === undefined ? "—" : c.fmt(v);
    const detail = c.ratio
      ? `${formatIndianNumber((r as Record<string, unknown>)[c.ratio[0]] as number)} ÷ ${formatIndianNumber((r as Record<string, unknown>)[c.ratio[1]] as number)}`
      : undefined;
    return (
      <TableCell key={c.key} className="text-right tabular-nums" title={detail}>
        {text}
      </TableCell>
    );
  };

  return (
    <div className="space-y-2">
      <Table>
        <TableHeader>
          <TableRow>
            {header("campaign_name", "Campaign")}
            {COLUMNS.map((c) => header(c.key, c.label, c.title))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {campaigns.map((r) => (
            <TableRow key={r.campaign_id}>
              <TableCell className="whitespace-nowrap">
                <Link href={`/campaigns/${r.campaign_id}?date=${date}`} className="font-medium underline-offset-2 hover:underline">
                  {r.campaign_name}
                </Link>
                <span className="block text-xs text-muted-foreground">
                  {r.campaign_id} · {r.owner_name ?? "—"}
                  {r.archived_at ? " · archived" : ""}
                </span>
              </TableCell>
              {COLUMNS.map((c) => cell(r, c))}
            </TableRow>
          ))}
          {walkIn && (
            <TableRow className="bg-muted/40">
              <TableCell className="whitespace-nowrap">
                {walkIn.campaign_name}
                <span className="block text-xs text-muted-foreground">no campaign, no spend</span>
              </TableCell>
              {COLUMNS.map((c) => cell(walkIn, c))}
            </TableRow>
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell className="font-semibold">Total</TableCell>
            {COLUMNS.map((c) =>
              c.key.startsWith("share_") ? (
                <TableCell key={c.key} className="text-right">100%</TableCell>
              ) : (
                cell(totals, c)
              ),
            )}
          </TableRow>
        </TableFooter>
      </Table>
      <p className="text-xs text-muted-foreground">
        Click a column to sort. Hover a rate to see numerator ÷ denominator. Total Reg→Visit counts registered people only (
        {formatIndianNumber(totals.visitors_registered)} ÷ {formatIndianNumber(totals.registered)} ={" "}
        {formatPercent(totals.show_up_rate, 2)}); including walk-ins, all visitors ÷ registered ={" "}
        {formatPercent(totals.visitors_per_registered)}. &quot;—&quot; means the denominator is 0.
      </p>
    </div>
  );
}
