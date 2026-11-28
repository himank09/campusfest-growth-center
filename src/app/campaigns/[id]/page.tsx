import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChartCard } from "@/components/chart-card";
import { CampaignDailyChart } from "@/components/charts/diagnose-charts";
import { InfoTip } from "@/components/info-tip";
import { EmptyState, Funnel } from "@/components/metrics-ui";
import { NotConfigured, PageError, PageSkeleton } from "@/components/page-states";
import { DailyEditor, type DailyRecord } from "@/components/manage/daily-editor";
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
  // Checked at REQUEST time (after connection()), never baked into the static shell at build time.
  if (!isDbConfigured()) return <NotConfigured />;
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(id)) notFound();
  const { date } = await resolveSnapshot(searchParams);

  let metrics, series, engagement, attendance, daily, tasks, log;
  try {
    [metrics, series, engagement, attendance, daily, tasks, log] = await Promise.all([
      getCampaignMetrics(date),
      getDailySeries(HISTORY_START, date, id),
      getEngagement(date, id),
      getAttendance(date, id),
      getDb()
        .from("daily_marketing")
        .select("*")
        .eq("campaign_id", id)
        .order("activity_date", { ascending: false })
        .then(({ data, error }) => {
          if (error) throw new Error(error.message);
          return (data ?? []) as DailyRecord[];
        }),
      getDb()
        .from("tasks")
        .select("id, title, owner_id, due_date, status, source")
        .eq("campaign_id", id)
        .order("due_date")
        .then(({ data }) => data ?? []),
      getDb()
        .from("change_log")
        .select("id, table_name, row_id, field, old_value, new_value, actor, at")
        .or(`and(table_name.eq.campaigns,row_id.eq.${id}),and(table_name.eq.daily_marketing,row_id.like.AD-${id}-*)`)
        .order("at", { ascending: false })
        .limit(50)
        .then(({ data }) => data ?? []),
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
        <Link href={`/campaigns?date=${date}`} className="eyebrow mb-3 inline-block hover:text-foreground">
          ← All campaigns
        </Link>
        <PageHero
          eyebrow={`Campaign ${row.campaign_id} · ${row.channel} · end of ${date} IST`}
          title={row.campaign_name}
          aside={
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{row.campaign_id}</Badge>
              <Badge variant="outline">{row.campaign_status}</Badge>
              {row.archived_at && <Badge variant="destructive">archived</Badge>}
            </div>
          }
        >
          Owner {row.owner_name ?? "—"}.
        </PageHero>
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
          <CardTitle>Daily metrics (editable)</CardTitle>
          <CardDescription>
            All {daily.length} rows for this campaign. Edits are logged and update every dashboard, the decisions and the AI
            analyst immediately.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DailyEditor campaignId={id} rows={daily} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tasks for this campaign</CardTitle>
            <div className="flex gap-2 pt-1">
              <Link href={`/manage?tab=tasks&new=1&campaign=${id}&owner=${row.owner_id ?? ""}`} className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1 text-xs font-medium text-background transition hover:-translate-y-0.5 hover:bg-primary">
                + Create a task
              </Link>
              <Link href="/manage?tab=tasks" className="inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ring-foreground/15 transition hover:bg-foreground/5">All tasks</Link>
            </div>
          </CardHeader>
          <CardContent>
            {tasks.length ? (
              <Table>
                <TableBody>
                  {tasks.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="whitespace-normal">
                        {t.title} {t.source === "ai" && <Badge variant="secondary">AI</Badge>}
                      </TableCell>
                      <TableCell className="tabular-nums">{t.due_date}</TableCell>
                      <TableCell>{t.status.replace("_", " ")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No tasks for this campaign" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Change log</CardTitle>
            <CardDescription>Edits to this campaign and its daily rows (latest 50).</CardDescription>
          </CardHeader>
          <CardContent className="max-h-80 overflow-auto">
            {log.length ? (
              <Table>
                <TableBody>
                  {log.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {new Intl.DateTimeFormat("en-IN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(l.at))}
                      </TableCell>
                      <TableCell className="text-xs">{l.actor}</TableCell>
                      <TableCell className="font-mono text-xs">{l.row_id}</TableCell>
                      <TableCell className="text-xs">
                        {l.field}: {(l.old_value ?? "—").slice(0, 30)} → {(l.new_value ?? "—").slice(0, 30)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <EmptyState title="No edits yet" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
