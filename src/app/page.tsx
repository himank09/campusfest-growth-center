import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import { connection } from "next/server";
import { AlertTriangleIcon } from "lucide-react";
import { CampaignFilter } from "@/components/campaign-filter";
import { ChartCard } from "@/components/chart-card";
import { CumulativeSpendChart, DailySpendChart, RegistrationsChart } from "@/components/charts/measure-charts";
import { AssumptionBadge, Funnel, KpiCard } from "@/components/metrics-ui";
import { NotConfigured, PageError, PageSkeleton } from "@/components/page-states";
import { InfoTip } from "@/components/info-tip";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isDbConfigured } from "@/lib/env";
import { formatIndianNumber, formatINR, formatPercent } from "@/lib/format";
import {
  getAssumptions,
  getAttendance,
  getCampaignMetrics,
  getDailySeries,
  getDailySpendByCampaign,
  getOverview,
  getProjection,
} from "@/lib/metrics";
import { HISTORY_END, HISTORY_START } from "@/lib/metrics/dates";
import { DEFINITIONS } from "@/lib/metrics/definitions";
import { daysBetween, pacePointsFromAssumptions, paceShare } from "@/lib/metrics/diagnose";
import { resolveSnapshot, type PageSearchParams } from "@/lib/snapshot";

export default function MeasurePage({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Measure searchParams={searchParams} />
    </Suspense>
  );
}

async function Measure({ searchParams }: { searchParams: PageSearchParams }) {
  await connection();
  // Checked at REQUEST time (after connection()), never baked into the static shell at build time.
  if (!isDbConfigured()) return <NotConfigured />;
  const snap = await resolveSnapshot(searchParams);
  const date = snap.date;
  let data: Omit<Data, "date" | "campaignFilter">;
  try {
    const [overview, metrics, series, spendDaily, projection, assumptions, att2025] = await Promise.all([
      getOverview(date),
      getCampaignMetrics(date),
      getDailySeries(HISTORY_START, date),
      getDailySpendByCampaign(HISTORY_START, date),
      getProjection(date),
      getAssumptions(),
      getAttendance(HISTORY_END), // final-data attendance by status, for the status warning
    ]);
    data = { overview, metrics, series, spendDaily, projection, assumptions, att2025 };
  } catch (err) {
    return <PageError error={err} />;
  }
  return <MeasureView date={date} campaignFilter={snap.campaign} {...data} />;
}

type Data = {
  date: string;
  campaignFilter: string | null;
  overview: Awaited<ReturnType<typeof getOverview>>;
  metrics: Awaited<ReturnType<typeof getCampaignMetrics>>;
  series: Awaited<ReturnType<typeof getDailySeries>>;
  spendDaily: Awaited<ReturnType<typeof getDailySpendByCampaign>>;
  projection: Awaited<ReturnType<typeof getProjection>>;
  assumptions: Awaited<ReturnType<typeof getAssumptions>>;
  att2025: Awaited<ReturnType<typeof getAttendance>>;
};

function MeasureView({ date, campaignFilter, overview, metrics, series, spendDaily, projection, assumptions, att2025 }: Data) {
  const { kpis, target, totals } = overview;
  const version = target?.target_version ?? null;
  const campaigns = metrics.rows
    .filter((r) => !r.is_unattributed && !r.archived_at)
    .map((r) => ({ id: r.campaign_id!, name: r.campaign_name }));

  // Funnel: all campaigns (totals) or the selected campaign's row.
  const selected = campaignFilter ? metrics.rows.find((r) => (campaignFilter === "UNATTRIBUTED" ? r.is_unattributed : r.campaign_id === campaignFilter)) : null;
  const f = selected ?? totals;
  const funnelName = selected ? selected.campaign_name : "All campaigns (incl. walk-ins)";

  // Pace curve (assumption): share of final registrations by days-before-opening × goal in effect that day.
  const pacePoints = pacePointsFromAssumptions(assumptions);
  const opening = att2025.event_days.day1;
  const regData = series.map((d) => {
    const share = paceShare(pacePoints, daysBetween(d.date, opening));
    return {
      date: d.date,
      registrations: d.cum_registrations,
      goal: d.registration_goal,
      pace: share !== null && d.registration_goal !== null ? Math.round(share * d.registration_goal) : null,
    };
  });
  const lastReg = regData.at(-1);

  // Daily spend pivoted to one column per campaign.
  const byDate = new Map<string, Record<string, number | string>>();
  for (const d of series) byDate.set(d.date, { date: d.date });
  for (const s of spendDaily) {
    const row = byDate.get(s.date);
    if (row) row[s.campaign_id] = s.spend;
  }
  const allCampaigns = metrics.rows.filter((r) => !r.is_unattributed).map((r) => ({ id: r.campaign_id!, name: r.campaign_name }));

  const statusByName = Object.fromEntries(att2025.by_status.map((s) => [s.status, s]));
  const eventStarted = projection.event_started;

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="01 · Measure · CampusFest 2025"
        title={<>Measure</>}
        aside={
          <div className="text-right">
            <p className="eyebrow text-foreground/60">Snapshot</p>
            <p className="numeral text-2xl">{date}</p>
            <p className="eyebrow text-foreground/60">end of day, IST</p>
          </div>
        }
      >
        The festival&apos;s funnel against its targets. External people only;{" "}
        {formatIndianNumber(overview.excluded.identified_total)} internal/staff/test records excluded{" "}
        <InfoTip text={DEFINITIONS.excluded} />.
      </PageHero>

      {/* KPI cards */}
      <section aria-label="Key metrics vs targets" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Identified external people" definition={DEFINITIONS.identified} {...kpis.identified} version={version} />
        <KpiCard title="Registered external people" definition={DEFINITIONS.registered} {...kpis.registered} version={version} />
        <KpiCard title="Verified unique visitors" definition={DEFINITIONS.visitors} {...kpis.visitors} version={version} />
        <KpiCard
          title="Spend vs budget"
          definition={`${DEFINITIONS.spend} ${DEFINITIONS.budget}`}
          {...kpis.spend}
          money
          goalLabel="Budget"
          version={version}
          extra={
            <p className="text-xs text-muted-foreground">
              Remaining: {kpis.spend.remaining === null ? "—" : formatINR(kpis.spend.remaining)}
              {kpis.spend.remaining !== null && kpis.spend.remaining < 0 && (
                <span className="ml-1 font-medium text-destructive">Over budget</span>
              )}
            </p>
          }
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Identified funnel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Growth funnel: {funnelName}</CardTitle>
              <CampaignFilter campaigns={campaigns} value={campaignFilter} includeWalkIns />
            </div>
            <CardDescription>
              Distinct external people at each stage. Hover a % to see its numerator and denominator.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Funnel
              stages={[
                { label: "Identified", value: f.identified, definition: DEFINITIONS.identified },
                { label: "Registered", value: f.registered, definition: DEFINITIONS.registered },
                { label: "Confirmed", value: f.confirmed, definition: DEFINITIONS.confirmed },
                { label: "Verified visitors", value: f.visitors, definition: DEFINITIONS.visitors },
              ]}
            />
            {f.visitors_unregistered > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                Verified visitors include {formatIndianNumber(f.visitors_unregistered)} unregistered walk-ins, so
                &quot;confirmed → visitors&quot; is not a pure conversion. Confirmed registrants who attended:{" "}
                {formatIndianNumber(f.visitors_confirmed)} of {formatIndianNumber(f.confirmed)} (
                {formatPercent(f.confirmed > 0 ? f.visitors_confirmed / f.confirmed : null)}).
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
          </CardContent>
        </Card>

        {/* Anonymous funnel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              Anonymous funnel <InfoTip text={DEFINITIONS.anonymous_funnel} />
            </CardTitle>
            <CardDescription>
              <strong>Anonymous events, not people.</strong> Platform-reported daily counts{selected ? ` for ${selected.campaign_name}` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {"impressions" in f && f.impressions !== null ? (
              <Table>
                <TableBody>
                  {[
                    ["Impressions", f.impressions, null],
                    ["Clicks", f.clicks, f.impressions ? `CTR ${formatPercent((f.clicks ?? 0) / f.impressions, 2)}` : null],
                    ["Landing-page sessions", f.sessions, f.clicks ? `${formatPercent((f.sessions ?? 0) / f.clicks)} of clicks` : null],
                    ["Registration starts", f.registration_starts, f.sessions ? `${formatPercent((f.registration_starts ?? 0) / f.sessions)} of sessions` : null],
                  ].map(([label, v, note]) => (
                    <TableRow key={String(label)}>
                      <TableCell className="whitespace-normal">
                        {label}
                        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatIndianNumber(v as number)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="whitespace-normal">
                      <span className="inline-flex items-center gap-1">
                        Reported reach <InfoTip text={DEFINITIONS.reach} />
                      </span>
                      <span className="block text-xs text-muted-foreground">sum of daily, not unique people</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(f.reach_sum)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : (
              <p className="text-sm text-muted-foreground">Walk-ins have no ad or landing-page data.</p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Projection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              Projected final visitors <InfoTip text={DEFINITIONS.projection} />
            </CardTitle>
            <CardDescription>
              {eventStarted ? (
                <>Event has started: actual verified visitors so far {formatIndianNumber(projection.actual_visitors)}.</>
              ) : (
                <span className="font-medium text-amber-800 dark:text-amber-300">Projection based on assumptions.</span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold tabular-nums">{formatIndianNumber(projection.projected.base)}</span>
              <span className="text-muted-foreground">
                range {formatIndianNumber(projection.projected.low)}–{formatIndianNumber(projection.projected.high)}
              </span>
              <AssumptionBadge />
            </div>
            <p className="text-xs text-muted-foreground">
              {formatIndianNumber(projection.projected.registered_visitors_base)} from {formatIndianNumber(projection.registered)} registrations
              so far + {formatIndianNumber(projection.projected.walk_ins_base)} walk-ins. Does not forecast new sign-ups.
              {projection.event_over && (
                <> Actual: <strong>{formatIndianNumber(projection.actual_visitors)}</strong>.</>
              )}
            </p>
            <details className="text-xs">
              <summary className="cursor-pointer font-medium">Assumptions used</summary>
              <ul className="mt-2 space-y-1">
                {projection.by_campaign.map((c) => (
                  <li key={c.campaign_id}>
                    {c.campaign_name}: show-up {formatPercent(c.assumed_show_up_rate)}
                    {c.uses_default_rate ? " (default rate)" : ""} × {formatIndianNumber(c.registered)} registered
                  </li>
                ))}
                <li>Walk-in share of visitors: {formatPercent(projection.walk_in_share)}</li>
                <li>Range: ± {formatPercent(projection.range_pts, 0)} on each show-up rate</li>
                <li className="text-muted-foreground">Source: {projection.assumptions[0]?.source ?? "—"}. Edit on the Manage page.</li>
              </ul>
            </details>
            <p className="text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
          </CardContent>
        </Card>

        {/* Status breakdown */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              Registration status at snapshot <InfoTip text={DEFINITIONS.status} />
            </CardTitle>
            <CardDescription>External registrations by their latest status on or before the snapshot.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Registrations</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                  <TableHead className="text-right">2025 attendance rate (final data)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(
                  [
                    ["confirmed", totals.confirmed],
                    ["waitlisted", totals.waitlisted],
                    ["interested", totals.interested],
                    ["cancelled", totals.cancelled],
                    ...(totals.no_status ? [["no status yet", totals.no_status]] : []),
                  ] as [string, number][]
                ).map(([s, n]) => (
                  <TableRow key={s}>
                    <TableCell className="capitalize">{s}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(n)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(totals.registered ? n / totals.registered : null)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {statusByName[s]
                        ? `${formatPercent(statusByName[s].visit_rate)} (${formatIndianNumber(statusByName[s].visitors)} of ${formatIndianNumber(statusByName[s].registrations)})`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {(statusByName.waitlisted?.visitors === 0 || statusByName.interested?.visitors === 0) && (
              <p role="note" className="mt-3 flex items-start gap-2 rounded-md border border-amber-500 bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  <strong>Warning:</strong> waitlisted and interested registrants had{" "}
                  {formatPercent(statusByName.waitlisted?.visit_rate ?? null, 0)} and{" "}
                  {formatPercent(statusByName.interested?.visit_rate ?? null, 0)} attendance in 2025. They are not
                  future visitors unless they become confirmed.
                </span>
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">Data as of end of {date} (IST); attendance rates from the final 2025 data ({HISTORY_END}).</p>
          </CardContent>
        </Card>
      </div>

      <ChartCard
        title="Cumulative registrations vs goal and pace"
        description={
          <>
            Actual vs the registration goal in effect and the pace curve. <AssumptionBadge /> The pace curve assumes 2025&apos;s
            registration timing.{" "}
            {lastReg && lastReg.pace !== null && (
              <strong>
                At {date}: {formatIndianNumber(lastReg.registrations)} actual vs {formatIndianNumber(lastReg.pace)} on pace (
                {lastReg.registrations >= lastReg.pace ? "ahead" : "behind"} by {formatIndianNumber(Math.abs(lastReg.registrations - lastReg.pace))}).
              </strong>
            )}
          </>
        }
        asOf={date}
        definition={DEFINITIONS.pace}
      >
        <RegistrationsChart data={regData} />
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Daily net spend by campaign"
          description="Bars below zero are vendor credits (kept, not clipped)."
          asOf={date}
          definition={DEFINITIONS.spend}
        >
          <DailySpendChart data={[...byDate.values()] as { date: string }[] & Record<string, number | string>[]} campaigns={allCampaigns} />
        </ChartCard>
        <ChartCard
          title="Cumulative spend vs budget"
          description="The budget steps up when a new target version takes effect (revised plan from 15 Mar 09:00)."
          asOf={date}
          definition={DEFINITIONS.budget}
        >
          <CumulativeSpendChart data={series.map((d) => ({ date: d.date, spend: d.cum_spend, budget: d.budget }))} />
        </ChartCard>
      </div>
    </div>
  );
}
