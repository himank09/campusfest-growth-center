import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BanIcon, EyeIcon, PlusIcon, RocketIcon, WrenchIcon } from "lucide-react";
import { PriorityList, Simulator } from "@/components/decide/simulator";
import { RulesEditor } from "@/components/decide/rules-editor";
import { AssumptionBadge } from "@/components/metrics-ui";
import { NotConfigured, PageSkeleton } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isDbConfigured } from "@/lib/env";
import { formatINR, formatPercent } from "@/lib/format";
import { getAssumptions, getDecisions, getOverview } from "@/lib/metrics";
import type { Call, Decision, Move, SimCampaign } from "@/lib/metrics/decide";
import { resolveSnapshot, type PageSearchParams } from "@/lib/snapshot";
import { istDatePlus, taskHref } from "@/lib/task-link";

export const metadata: Metadata = { title: "Decide · CampusFest Growth Center" };

export default function DecidePage({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Decide searchParams={searchParams} />
    </Suspense>
  );
}

const CALL_STYLE: Record<Call, { icon: React.ElementType; cls: string; label: string }> = {
  Scale: { icon: RocketIcon, cls: "border-emerald-600 text-emerald-800 dark:text-emerald-300", label: "Scale" },
  Change: { icon: WrenchIcon, cls: "border-amber-600 text-amber-800 dark:text-amber-300", label: "Change" },
  Stop: { icon: BanIcon, cls: "border-red-600 text-red-700 dark:text-red-300", label: "Stop" },
  Watch: { icon: EyeIcon, cls: "border-slate-500 text-slate-700 dark:text-slate-300", label: "Watch" },
};

function CallBadge({ call }: { call: Call }) {
  const s = CALL_STYLE[call];
  const Icon = s.icon;
  // Icon + word, never colour alone.
  return (
    <Badge variant="outline" className={`gap-1 ${s.cls}`}>
      <Icon className="size-3.5" aria-hidden /> {s.label}
    </Badge>
  );
}

const CALL_ACCENT: Record<Call, string> = {
  Scale: "bg-emerald-600",
  Change: "bg-amber-500",
  Stop: "bg-red-600",
  Watch: "bg-slate-400",
};

/** One campaign's call: the verdict, two mini gauges against the benchmarks, the action, and a task button. */
function CallCard({ d, date, overall, median }: { d: Decision; date: string; overall: number | null; median: number | null }) {
  const cpvPct = overall && d.cost_per_visitor !== null ? Math.min(1, d.cost_per_visitor / (overall * 2.5)) : 0;
  const avgPct = overall ? 1 / 2.5 : 0;
  const showPct = d.show_up_rate ?? 0;
  return (
    <li aria-label={`${d.campaign_name}, ${d.call}`} className="list-none">
      <Card className="h-full">
        <div className={`absolute inset-x-0 top-0 h-1 rounded-t-2xl ${CALL_ACCENT[d.call]}`} aria-hidden />
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link href={`/campaigns/${d.campaign_id}?date=${date}`} className="block truncate text-base font-medium hover:text-primary">
                {d.campaign_name}
              </Link>
              <p className="text-xs text-muted-foreground">{d.owner_name ?? "No owner"}</p>
            </div>
            <CallBadge call={d.call} />
          </div>
        </CardHeader>
        <CardContent className="flex h-full flex-col gap-3">
          <Gauge
            label="₹ per visitor"
            value={formatINR(d.cost_per_visitor, 0)}
            pct={cpvPct}
            mark={avgPct}
            markLabel={`avg ${formatINR(overall, 0)}`}
            good={d.cost_per_visitor !== null && overall !== null && d.cost_per_visitor <= overall}
          />
          <Gauge
            label="Show-up"
            value={formatPercent(d.show_up_rate)}
            pct={showPct}
            mark={median ?? 0}
            markLabel={`median ${formatPercent(median, 0)}`}
            good={d.show_up_rate !== null && median !== null && d.show_up_rate >= median}
          />
          <p className="text-sm leading-snug">{d.action}</p>
          <details className="group text-xs text-muted-foreground">
            <summary className="cursor-pointer list-none select-none hover:text-foreground">
              <span className="group-open:hidden">Show the rule ▸</span>
              <span className="hidden group-open:inline">Hide the rule ▾</span>
            </summary>
            <p className="mt-1 leading-relaxed">{d.reason}</p>
          </details>
          <div className="mt-auto flex justify-end pt-1">
            <Link
              aria-label="Create task from this recommendation"
              title="Create a task from this recommendation"
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-3.5 py-1.5 text-xs font-medium text-background transition hover:-translate-y-0.5 hover:bg-primary"
              href={taskHref({
                title: `${d.call}: ${d.campaign_name}`,
                description: `Evidence (snapshot ${date}): ${d.reason} Recommended: ${d.action} Rule thresholds are defaults set on the Decide page.`,
                campaignId: d.campaign_id,
                ownerId: d.owner_id,
                priority: d.call === "Stop" || d.call === "Scale" ? "high" : "medium",
                due: istDatePlus(7),
              })}
            >
              <PlusIcon className="size-3.5" aria-hidden /> Task
            </Link>
          </div>
        </CardContent>
      </Card>
    </li>
  );
}

function Gauge({ label, value, pct, mark, markLabel, good }: { label: string; value: string; pct: number; mark: number; markLabel: string; good: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">
          {value} <span className="font-normal text-muted-foreground">· {markLabel}</span>
        </span>
      </div>
      <div className="relative mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
        <div className={`bar-grow h-full rounded-full ${good ? "bg-primary" : "bg-foreground/35"}`} style={{ width: `${Math.max(2, pct * 100)}%` }} />
        <div className="absolute -top-1 h-3.5 w-0.5 rounded bg-foreground/70" style={{ left: `${mark * 100}%` }} />
      </div>
    </div>
  );
}

async function Decide({ searchParams }: { searchParams: PageSearchParams }) {
  await connection();
  // Checked at REQUEST time (after connection()), never baked into the static shell at build time.
  if (!isDbConfigured()) return <NotConfigured />;
  const { date } = await resolveSnapshot(searchParams);
  // Errors are handled by app/error.tsx.
  const [{ metrics, context, rules }, overview, assumptions] = await Promise.all([
    getDecisions(date),
    getOverview(date),
    getAssumptions(),
  ]);

  const budget = overview.kpis.spend.goal;
  const spend = overview.kpis.spend.actual;
  const diminishing = assumptions.find((a) => a.key === "reallocation_diminishing_factor")?.value ?? 0;
  const sims: SimCampaign[] = metrics.rows
    .filter((r) => !r.is_unattributed && !r.archived_at)
    .map((r) => ({ campaign_id: r.campaign_id!, campaign_name: r.campaign_name, spend: r.spend ?? 0, cost_per_visitor: r.cost_per_visitor }));

  // Start the simulator with a meaningful example: worst Stop → best Scale.
  const stop = context.decisions.find((d) => d.call === "Stop");
  const scale = context.decisions.find((d) => d.call === "Scale");
  const initialMoves: Move[] =
    stop && scale ? [{ from: stop.campaign_id, to: scale.campaign_id, amount_inr: Math.min(30000, stop.spend) }] : [];

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow={`03 · Decide · end of ${date} IST`}
        title="Decide"
        aside={
          <div className="flex gap-6 text-right">
            <div>
              <p className="eyebrow text-foreground/60">Overall ₹/visitor</p>
              <p className="numeral text-2xl">{formatINR(context.overall_cost_per_visitor, 1)}</p>
            </div>
            <div>
              <p className="eyebrow text-foreground/60">Median show-up</p>
              <p className="numeral text-2xl">{formatPercent(context.median_show_up)}</p>
            </div>
          </div>
        }
      >
        What to scale, change, stop or watch, from editable rules.
      </PageHero>

      <section aria-labelledby="calls-title" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="calls-title" className="font-heading text-[0.8125rem] font-medium tracking-[0.08em] uppercase">
            Campaign calls
          </h2>
          <p className="text-xs text-muted-foreground">Rules are editable below · archived campaigns and walk-ins aren&apos;t judged</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {context.decisions.map((d) => (
            <CallCard
              key={d.campaign_id}
              d={d}
              date={date}
              overall={context.overall_cost_per_visitor}
              median={context.median_show_up}
            />
          ))}
        </ul>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Budget reallocation simulator <AssumptionBadge />
          </CardTitle>
          <CardDescription>
            Move rupees between campaigns and see the projected change in verified visitors at 2025 rates. A plan over budget is
            blocked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Simulator campaigns={sims} budget={budget} spend={spend} defaultDiminishing={diminishing} initialMoves={initialMoves} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Priority list</CardTitle>
          <CardDescription>Initiatives ranked by expected visitors × confidence ÷ cost. Edit amounts and confidence to re-rank.</CardDescription>
        </CardHeader>
        <CardContent>
          <PriorityList ctx={context} campaigns={sims} budget={budget} spend={spend} diminishing={diminishing} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Decision rules</CardTitle>
          <CardDescription>
            Defaults chosen as a starting point (see README). Change a value and the calls above recalculate; the change is logged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RulesEditor rules={rules} />
        </CardContent>
      </Card>
    </div>
  );
}
