import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChartCard } from "@/components/chart-card";
import { CampaignDailyChart } from "@/components/charts/diagnose-charts";
import { InfoTip } from "@/components/info-tip";
import { EmptyState, Funnel } from "@/components/metrics-ui";
import { NotConfigured, PageError, PageSkeleton } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/lib/db/server";
import { isDbConfigured } from "@/lib/env";
import { formatIndianNumber, formatINR, formatPercent } from "@/lib/format";
import { getAttendance, getCampaignMetrics, getDailySeries, getEngagement } from "@/lib/metrics";
import { HISTORY_START } from "@/lib/metrics/dates";
import { DEFINITIONS } from "@/lib/metrics/definitions";
import { findBottlenecks } from "@/lib/metrics/diagnose";
import { resolveSnapshot, type PageSearchParams } from "@/lib/snapshot";

type Props = { params: Promise<{ id: string }>; searchParams: PageSearchParams };

export default function CampaignDetailPage(props: Props) {
  if (!isDbConfigured()) return <NotConfigured />;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Detail {...props} />
    </Suspense>
  );
}

const EVENT_LABELS: Record<string, string> = {
  brochure_download: "Downloaded brochure",
  event_question_submitted: "Asked an event question",
  nurture_email_opened: "Opened a nurture email",
  nurture_email_clicked: "Clicked a nurture email",
  page_visit: "Visited a page",
  registration_start: "Started registration",
};

async function Detail({ params, searchParams }: Props) {
  await connection();
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) notFound();
  const { date } = await resolveSnapshot(searchParams);

  let metrics, series, engagement, attendance, daily;
  try {
    [metrics, series, engagement, attendance, daily] = await Promise.all([
      getCampaignMetrics(date),
      getDailySeries(HISTORY_START, date, id),
      getEngagement(date, id),
      getAttendance(date, id),
      getDb()
        .from("daily_marketing")
        .select("*")
        .eq("campaign_id", id)
        .lte("activity_date", date)
        .order("activity_date", { ascending: false })
        .then(({ data, error }) => {
          if (error) throw new Error(error.message);
          return data ?? [];
        }),
    ]);
  } catch (err) {
    return <PageError error={err} />;
  }

  const row = metrics.rows.find((r) => r.campaign_id === id);
  if (!row) notFound();
  const bottleneck = findBottlenecks(metrics.rows).bottlenecks.find((b) => b.campaign_id === id);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/campaigns?date=${date}`} className="text-sm text-muted-foreground hover:underline">
          ← All campaigns
        </Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold">
          {row.campaign_name}
          <Badge variant="secondary">{row.campaign_id}</Badge>
          <Badge variant="outline">{row.campaign_status}</Badge>
          {row.archived_at && <Badge variant="destructive">archived</Badge>}
        </h1>
        <p className="text-sm text-muted-foreground">
          Channel {row.channel} · Owner {row.owner_name ?? "—"} · Snapshot: end of {date} (IST)
        </p>
        {bottleneck && (
          <p className="mt-2 text-sm">
            <strong>Bottleneck:</strong> {bottleneck.text} ({bottleneck.gap_pts} pts).
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Funnel</CardTitle>
            <CardDescription>Distinct external people attributed to this campaign.</CardDescription>
          </CardHeader>
          <CardContent>
            <Funnel
              stages={[
                { label: "Identified", value: row.identified, definition: DEFINITIONS.identified },
                { label: "Registered", value: row.registered, definition: DEFINITIONS.registered },
                { label: "Confirmed", value: row.confirmed, definition: DEFINITIONS.confirmed },
                { label: "Verified visitors", value: row.visitors, definition: DEFINITIONS.visitors },
              ]}
            />
            <p className="mt-2 text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Key numbers</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {(
                  [
                    ["Spend (net)", formatINR(row.spend), DEFINITIONS.spend],
                    ["Share of total spend", formatPercent(row.share_of_spend), null],
                    ["₹ per visitor", formatINR(row.cost_per_visitor, 1), DEFINITIONS.cost_per],
                    ["₹ per registration", formatINR(row.cost_per_registration, 1), DEFINITIONS.cost_per],
                    ["Show-up rate", formatPercent(row.show_up_rate), DEFINITIONS.show_up_rate],
                    ["Cancel rate", formatPercent(row.cancel_rate), null],
                    ["Opt-out rate", `${formatPercent(row.opt_out_rate)} (${formatIndianNumber(row.opt_outs)} / ${formatIndianNumber(row.emails_sent)})`, DEFINITIONS.opt_out_rate],
                    ["CTR", formatPercent(row.ctr, 2), DEFINITIONS.ctr],
                    ["Reported reach (sum of daily, not unique)", formatIndianNumber(row.reach_sum), DEFINITIONS.reach],
                    ["Active days", formatIndianNumber(row.active_days), null],
                    ["Visitors on both days", formatIndianNumber(attendance.both_days), null],
                  ] as [string, string, string | null][]
                ).map(([k, v, def]) => (
                  <TableRow key={k}>
                    <TableCell className="whitespace-normal">
                      <span className="inline-flex items-center gap-1">
                        {k} {def && <InfoTip text={def} />}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="New registrations per day" asOf={date} definition={DEFINITIONS.registered}>
          <CampaignDailyChart data={series} dataKey="new_registrations" label="Registrations (people)" />
        </ChartCard>
        <ChartCard title="Net spend per day" description="Negative bars are vendor credits." asOf={date} definition={DEFINITIONS.spend}>
          <CampaignDailyChart data={series} dataKey="spend" label="Net spend (₹)" money />
        </ChartCard>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            Engagement and attendance <InfoTip text={DEFINITIONS.engagement_lift} />
          </CardTitle>
          <CardDescription>
            Visitor rate of this campaign&apos;s {formatIndianNumber(engagement.registrants)} registrants who did each action vs
            those who did not. <strong>Association, not causation.</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {engagement.registrants ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead className="text-right">Did it</TableHead>
                  <TableHead className="text-right">Visit rate if did</TableHead>
                  <TableHead className="text-right">Visit rate if not</TableHead>
                  <TableHead className="text-right">Difference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {engagement.effects
                  .filter((e) => e.did > 0 && e.did_not > 0)
                  .map((e) => (
                    <TableRow key={e.event_type}>
                      <TableCell>{EVENT_LABELS[e.event_type] ?? e.event_type}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatIndianNumber(e.did)}</TableCell>
                      <TableCell className="text-right tabular-nums" title={`${e.did_visitors} ÷ ${e.did}`}>
                        {formatPercent(e.did_visit_rate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums" title={`${e.did_not_visitors} ÷ ${e.did_not}`}>
                        {formatPercent(e.did_not_visit_rate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {e.difference_pts === null ? "—" : `${e.difference_pts > 0 ? "+" : ""}${e.difference_pts.toFixed(1)} pts`}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No registrants yet" />
          )}
          <p className="mt-2 text-xs text-muted-foreground">Data as of end of {date} (IST).</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daily metrics</CardTitle>
          <CardDescription>
            {daily.length} daily rows up to {date}. Impressions, clicks, reach, sessions and registration starts are anonymous
            events, not people. Editing these rows arrives with the Manage milestone.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-h-96 overflow-auto">
          {daily.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {["Date", "Impressions", "Clicks", "Reach (daily)", "Sessions", "Reg. starts", "Spend ₹", "Platform"].map((h) => (
                    <TableHead key={h} className={h === "Date" || h === "Platform" ? "" : "text-right"}>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {daily.map((d) => (
                  <TableRow key={d.activity_id}>
                    <TableCell className="tabular-nums">{d.activity_date}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(d.impressions)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(d.clicks)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(d.reported_reach)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(d.landing_page_sessions)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(d.registration_starts)}</TableCell>
                    <TableCell className={`text-right tabular-nums ${d.marketing_spend_inr < 0 ? "text-destructive" : ""}`}>
                      {formatINR(d.marketing_spend_inr)}
                      {d.marketing_spend_inr < 0 && <span className="sr-only"> (vendor credit)</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{d.platform}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No daily rows yet" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
