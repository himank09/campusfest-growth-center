import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoTip, RatioTip } from "@/components/info-tip";
import { formatIndianNumber, formatINR, formatPercent } from "@/lib/format";
import { CountUp } from "@/components/count-up";

/** KPI card: actual, goal, % attained, target version, and change vs 7 days earlier. */
export function KpiCard({
  title,
  definition,
  actual,
  goal,
  attainment,
  change_7d: change7d,
  version,
  money = false,
  goalLabel = "Goal",
  extra,
}: {
  title: string;
  definition: string;
  actual: number;
  goal: number | null;
  attainment: number | null;
  change_7d: number;
  version: string | null;
  money?: boolean;
  goalLabel?: string;
  extra?: React.ReactNode;
}) {
  const fmt = (n: number | null) => (money ? formatINR(n) : formatIndianNumber(n));
  const Icon = change7d > 0 ? ArrowUpRightIcon : change7d < 0 ? ArrowDownRightIcon : MinusIcon;
  return (
    <Card>
      <CardHeader>
        <CardDescription className="eyebrow flex items-center gap-1.5">
          {title} <InfoTip text={definition} />
        </CardDescription>
        <CardTitle className="numeral mt-1 text-4xl font-light normal-case tracking-[-0.04em]"><CountUp value={actual} money={money} /></CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5 text-sm">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-muted-foreground">
            {goalLabel} {goal === null ? "—" : fmt(goal)}
          </span>
          <span className="font-medium tabular-nums">
            {attainment === null ? "—" : `${formatPercent(attainment)} ${money ? "used" : "of goal"}`}
          </span>
        </div>
        {attainment !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="bar-grow h-full rounded-full bg-primary" style={{ width: `${Math.min(attainment, 1) * 100}%` }} />
          </div>
        )}
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Icon className="size-3.5" aria-hidden />
          {change7d > 0 ? "+" : ""}
          {money ? formatINR(change7d) : formatIndianNumber(change7d)} vs 7 days earlier
        </p>
        <p className="text-xs text-muted-foreground">Target version: {version ?? "none in effect"}</p>
        {extra}
      </CardContent>
    </Card>
  );
}

export type FunnelStage = { label: string; value: number; definition: string };

/** Horizontal funnel with the conversion % between stages (numerator/denominator on hover). */
export function Funnel({ stages }: { stages: FunnelStage[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <ol className="space-y-2">
      {stages.map((s, i) => {
        const prev = i > 0 ? stages[i - 1] : null;
        const rate = prev && prev.value > 0 ? s.value / prev.value : null;
        return (
          <li key={s.label}>
            {prev && (
              <p className="mb-1 pl-1 text-xs text-muted-foreground">
                ↓{" "}
                <RatioTip detail={`${formatIndianNumber(s.value)} ÷ ${formatIndianNumber(prev.value)}`}>
                  {formatPercent(rate)}
                </RatioTip>{" "}
                {prev.label.toLowerCase()} → {s.label.toLowerCase()}
              </p>
            )}
            <div className="flex items-center gap-3">
              <div className="w-44 shrink-0 text-sm">
                <span className="inline-flex items-center gap-1">
                  {s.label} <InfoTip text={s.definition} />
                </span>
              </div>
              <div className="relative h-7 flex-1 rounded-md bg-muted">
                <div
                  className="bar-grow h-full rounded-full bg-gradient-to-r from-primary to-[oklch(0.6_0.14_250)] transition-[width] duration-700 ease-out"
                  style={{ width: `${(s.value / max) * 100}%`, minWidth: s.value > 0 ? 4 : 0 }}
                />
              </div>
              <div className="w-20 shrink-0 text-right font-medium tabular-nums">{formatIndianNumber(s.value)}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function AssumptionBadge() {
  return (
    <Badge variant="outline" className="border-amber-500 text-amber-800 dark:text-amber-300">
      Assumption
    </Badge>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
      <p className="font-medium text-foreground">{title}</p>
      {children}
    </div>
  );
}
