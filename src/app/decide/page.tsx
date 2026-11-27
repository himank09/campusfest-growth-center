import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BanIcon, EyeIcon, RocketIcon, WrenchIcon } from "lucide-react";
import { PriorityList, Simulator } from "@/components/decide/simulator";
import { RulesEditor } from "@/components/decide/rules-editor";
import { AssumptionBadge } from "@/components/metrics-ui";
import { NotConfigured, PageSkeleton } from "@/components/page-states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isDbConfigured } from "@/lib/env";
import { formatINR, formatPercent } from "@/lib/format";
import { getAssumptions, getDecisions, getOverview } from "@/lib/metrics";
import type { Call, Move, SimCampaign } from "@/lib/metrics/decide";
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
        What to scale, change, stop or watch. Calls come from editable rules (defaults, not truth) applied to the same
        metrics as every other page.
      </PageHero>

      <Card>
        <CardHeader>
          <CardTitle>Campaign calls</CardTitle>
          <CardDescription>Each call lists the exact rule and numbers that triggered it.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Call</TableHead>
                <TableHead>Why (rule and numbers)</TableHead>
                <TableHead>Suggested action</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {context.decisions.map((d) => (
                <TableRow key={d.campaign_id}>
                  <TableCell className="whitespace-nowrap">
                    <Link href={`/campaigns/${d.campaign_id}?date=${date}`} className="font-medium hover:underline">
                      {d.campaign_name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{d.owner_name}</span>
                  </TableCell>
                  <TableCell>
                    <CallBadge call={d.call} />
                  </TableCell>
                  <TableCell className="max-w-md whitespace-normal text-sm">{d.reason}</TableCell>
                  <TableCell className="max-w-xs whitespace-normal text-sm">{d.action}</TableCell>
                  <TableCell>
                    <Link
                      className="whitespace-nowrap text-sm underline"
                      href={taskHref({
                        title: `${d.call}: ${d.campaign_name}`,
                        description: `Evidence (snapshot ${date}): ${d.reason} Recommended: ${d.action} Rule thresholds are defaults set on the Decide page.`,
                        campaignId: d.campaign_id,
                        ownerId: d.owner_id,
                        priority: d.call === "Stop" || d.call === "Scale" ? "high" : "medium",
                        due: istDatePlus(7),
                      })}
                    >
                      Create task from this recommendation
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-2 text-xs text-muted-foreground">
            Data as of end of {date} (IST). Archived campaigns and the walk-in row are not judged.
          </p>
        </CardContent>
      </Card>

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
