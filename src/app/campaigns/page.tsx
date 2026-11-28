import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AlertTriangleIcon } from "lucide-react";
import { CampaignTable } from "@/components/campaign-table";
import { ChartCard } from "@/components/chart-card";
import { EfficiencyQuadrant, WeeklyRegistrationsChart } from "@/components/charts/diagnose-charts";
import { EmptyState } from "@/components/metrics-ui";
import { InfoTip } from "@/components/info-tip";
import { NotConfigured, PageError, PageSkeleton } from "@/components/page-states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WeekPicker } from "@/components/week-picker";
import { isDbConfigured } from "@/lib/env";
import { formatIndianNumber, formatPercent } from "@/lib/format";
import { getCampaignMetrics, getWeeklyRegistrations } from "@/lib/metrics";
import { DEFINITIONS } from "@/lib/metrics/definitions";
import { comparableCampaigns, explainWeek, findBottlenecks, STAGES, weekStartOf } from "@/lib/metrics/diagnose";
import { first, resolveSnapshot, type PageSearchParams } from "@/lib/snapshot";

export const metadata: Metadata = { title: "Diagnose · CampusFest Growth Center" };

export default function DiagnosePage({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Diagnose searchParams={searchParams} />
    </Suspense>
  );
}

async function Diagnose({ searchParams }: { searchParams: PageSearchParams }) {
  await connection();
  // Checked at REQUEST time (after connection()), never baked into the static shell at build time.
  if (!isDbConfigured()) return <NotConfigured />;
  const snap = await resolveSnapshot(searchParams);
  const weekParam = first((await searchParams).week);
  const date = snap.date;
  let metrics, weekly;
  try {
    [metrics, weekly] = await Promise.all([getCampaignMetrics(date), getWeeklyRegistrations(date)]);
  } catch (err) {
    return <PageError error={err} />;
  }

  const { medians, bottlenecks } = findBottlenecks(metrics.rows);
  const comp = comparableCampaigns(metrics.rows);
  const names = Object.fromEntries(metrics.rows.filter((r) => r.campaign_id).map((r) => [r.campaign_id!, r.campaign_name]));

  // Weekly totals and the week to explain (default: the latest week up to the snapshot).
  const weekTotals = new Map<string, number>();
  for (const w of weekly) weekTotals.set(w.week_start, (weekTotals.get(w.week_start) ?? 0) + w.registrations);
  const weeks = [...weekTotals.keys()].sort();
  const snapWeek = weekStartOf(date);
  const defaultWeek = weeks.includes(snapWeek) ? snapWeek : weeks.at(-1);
  const week = weekParam && weeks.includes(weekParam) ? weekParam : defaultWeek;
  const change = week ? explainWeek(weekly, week, names) : null;

  const quadrant = comp
    .filter((r) => r.cost_per_visitor !== null && r.show_up_rate !== null)
    .map((r) => ({ name: r.campaign_name, costPerVisitor: Number(r.cost_per_visitor!.toFixed(1)), showUp: r.show_up_rate!, spend: r.spend ?? 0 }));

  return (
    <div className="space-y-6">
      <PageHero eyebrow={`02 · Diagnose · end of ${date} IST`} title="Diagnose">
        Which campaigns work, where the funnel leaks, and what changed. <InfoTip text={DEFINITIONS.attribution} />
      </PageHero>

      <Card>
        <CardHeader>
          <CardTitle>Campaign performance</CardTitle>
          <CardDescription>
            People counts are distinct external people; impressions and clicks are anonymous events. Share of spend vs share of
            registered visitors shows who pulls their weight.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {metrics.rows.length ? (
            <CampaignTable rows={metrics.rows} totals={metrics.totals} date={date} />
          ) : (
            <EmptyState title="No campaigns yet" />
          )}
          <p className="mt-1 text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bottlenecks</CardTitle>
            <CardDescription>
              For each campaign, the funnel stage furthest below the all-campaign median (percentage points). Campaigns with no
              registrations or archived are left out.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bottlenecks.length ? (
              <ul className="space-y-2">
                {bottlenecks.map((b) => (
                  <li key={b.campaign_id} className="flex items-start gap-2 text-sm">
                    <AlertTriangleIcon
                      className={`mt-0.5 size-4 shrink-0 ${b.gap_pts <= -10 ? "text-destructive" : "text-amber-600"}`}
                      aria-hidden
                    />
                    <span>
                      <strong>{b.text}</strong>{" "}
                      <span className="text-muted-foreground">
                        ({b.gap_pts} pts{b.gap_pts <= -10 ? ", large gap" : ""})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No campaign is below the median on any stage" />
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Stage</TableHead>
                  <TableHead className="text-right">Median across {comp.length} campaigns</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {STAGES.map((s) => (
                  <TableRow key={s.key}>
                    <TableCell>{s.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(medians[s.key], s.key === "ctr" ? 2 : 1)}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell>confirmed→visitor (all campaigns)</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPercent(metrics.totals.confirmed_to_visitor)} ({formatIndianNumber(metrics.totals.visitors_confirmed)} of{" "}
                    {formatIndianNumber(metrics.totals.confirmed)})
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
          </CardContent>
        </Card>

        <ChartCard
          title="Efficiency quadrant"
          description="Top-left is best: cheap visitors who show up. Bubble size = spend. Dashed lines: overall ₹/visitor and median show-up."
          asOf={date}
          definition={`${DEFINITIONS.cost_per} ${DEFINITIONS.show_up_rate}`}
        >
          {quadrant.length ? (
            <EfficiencyQuadrant data={quadrant} overallCostPerVisitor={metrics.totals.cost_per_visitor} medianShowUp={medians.show_up_rate} />
          ) : (
            <EmptyState title="No visitors yet at this snapshot">Cost per visitor and show-up need event-day data.</EmptyState>
          )}
        </ChartCard>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>What changed: week-over-week registrations</CardTitle>
            {weeks.length > 0 && week && <WeekPicker weeks={weeks} value={week} />}
          </div>
          <CardDescription>
            Observations only. The data records no reasons for changes, so any cause is a hypothesis to check.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {change && week ? (
            <>
              <p className="text-base font-medium">{change.text}</p>
              <div className="grid gap-4 lg:grid-cols-2">
                <WeeklyRegistrationsChart data={weeks.map((w) => ({ week: w, registrations: weekTotals.get(w) ?? 0 }))} selected={week} />
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign</TableHead>
                      <TableHead className="text-right">Week of {change.previous_week_start}</TableHead>
                      <TableHead className="text-right">Week of {week}</TableHead>
                      <TableHead className="text-right">Change</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {change.contributors.map((c) => (
                      <TableRow key={c.campaign_id ?? "walkin"}>
                        <TableCell>{c.campaign_name}</TableCell>
                        <TableCell className="text-right tabular-nums">{c.previous}</TableCell>
                        <TableCell className="text-right tabular-nums">{c.current}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {c.change > 0 ? "+" : ""}
                          {c.change}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">
                New external registrations by registration date; weeks start Monday (IST). Data as of end of {date} (IST).
              </p>
            </>
          ) : (
            <EmptyState title="No registrations yet at this snapshot" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
