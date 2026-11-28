"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { formatIndianNumber, formatINR, formatINRShort, formatPercent } from "@/lib/format";

const tick = { fontSize: 11, fill: "var(--muted-foreground)" };
const tooltipStyle = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: "var(--foreground)", fontWeight: 600 },
};
const shortDate = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]}`;
};

export type QuadrantPoint = { name: string; costPerVisitor: number; showUp: number; spend: number; label?: string };

/**
 * Efficiency quadrant: ₹ per visitor (x) vs show-up rate (y), bubble size = spend.
 * One colour + direct name labels (more than 3 categories can't be told apart by colour alone).
 * Reference lines at the overall ₹/visitor and the median show-up rate split the quadrants.
 */
export function EfficiencyQuadrant({
  data,
  overallCostPerVisitor,
  medianShowUp,
}: {
  data: QuadrantPoint[];
  overallCostPerVisitor: number | null;
  medianShowUp: number | null;
}) {
  // Direct-label only points with room around them; crowded points are named in the table below.
  const xs = data.map((d) => d.costPerVisitor);
  const xRange = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const labelled = data.map((d, i) => ({
    ...d,
    label: data.every(
      (o, j) => j === i || Math.abs(o.costPerVisitor - d.costPerVisitor) > 0.12 * xRange || Math.abs(o.showUp - d.showUp) > 0.08,
    )
      ? d.name
      : "",
  }));
  return (
    <div>
    <div className="h-80" role="img" aria-label="Scatter chart of cost per visitor against show-up rate by campaign, bubble size is spend">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 16, right: 24, bottom: 24, left: 8 }}>
          <CartesianGrid stroke="var(--border)" />
          <XAxis type="number" dataKey="costPerVisitor" tick={tick} tickFormatter={(v) => `₹${v}`} domain={[0, "auto"]}
            label={{ value: "Cost per verified visitor (₹) → worse", position: "insideBottom", offset: -14, style: tick }} />
          <YAxis type="number" dataKey="showUp" tick={tick} tickFormatter={(v) => `${Math.round(v * 100)}%`} domain={[0, 1]} width={48}
            label={{ value: "Show-up rate ↑ better", angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
          <ZAxis type="number" dataKey="spend" range={[80, 900]} name="Spend" />
          {overallCostPerVisitor !== null && (
            <ReferenceLine x={overallCostPerVisitor} stroke="var(--series-muted)" strokeDasharray="4 4"
              label={{ value: `overall ₹${Math.round(overallCostPerVisitor)}`, position: "top", style: tick }} />
          )}
          {medianShowUp !== null && (
            <ReferenceLine y={medianShowUp} stroke="var(--series-muted)" strokeDasharray="4 4"
              label={{ value: `median ${formatPercent(medianShowUp)}`, position: "right", style: tick }} />
          )}
          <Tooltip
            {...tooltipStyle}
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const p = active && payload?.[0]?.payload as QuadrantPoint | undefined;
              if (!p) return null;
              return (
                <div className="rounded-md border bg-popover p-2 text-xs shadow">
                  <p className="font-semibold">{p.name}</p>
                  <p>₹/visitor: {formatINR(p.costPerVisitor, 1)}</p>
                  <p>Show-up: {formatPercent(p.showUp)}</p>
                  <p>Spend: {formatINR(p.spend)}</p>
                </div>
              );
            }}
          />
          <Scatter data={labelled} fill="var(--series-1)" fillOpacity={0.75} stroke="var(--background)" strokeWidth={2} isAnimationActive={false}>
            <LabelList dataKey="label" position="top" style={{ fontSize: 11, fill: "var(--foreground)" }} />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
    <details className="mt-2 text-xs">
    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show values as a table</summary>
    <table className="mt-2 w-full text-xs">
      <caption className="sr-only">Values plotted in the efficiency quadrant</caption>
      <thead>
        <tr className="text-muted-foreground">
          <th className="text-left font-normal">Campaign</th>
          <th className="text-right font-normal">₹/visitor</th>
          <th className="text-right font-normal">Show-up</th>
          <th className="text-right font-normal">Spend</th>
        </tr>
      </thead>
      <tbody>
        {[...data].sort((a, b) => a.costPerVisitor - b.costPerVisitor).map((d) => (
          <tr key={d.name}>
            <td>{d.name}</td>
            <td className="text-right tabular-nums">{formatINR(d.costPerVisitor, 1)}</td>
            <td className="text-right tabular-nums">{formatPercent(d.showUp)}</td>
            <td className="text-right tabular-nums">{formatINR(d.spend)}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </details>
    </div>
  );
}

/** Weekly new registrations (weeks start Monday, IST). The selected week is highlighted. */
export function WeeklyRegistrationsChart({ data, selected }: { data: { week: string; registrations: number }[]; selected: string }) {
  return (
    <div className="h-56" role="img" aria-label="Bar chart of new registrations per week">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 16, bottom: 20, left: 8 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="week" tickFormatter={shortDate} tick={tick}
            label={{ value: "Week starting (Monday, IST)", position: "insideBottom", offset: -12, style: tick }} />
          <YAxis tick={tick} width={44}
            label={{ value: "New registrations", angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
          <Tooltip {...tooltipStyle} labelFormatter={(l) => `Week of ${shortDate(String(l))}`}
            formatter={(v) => [formatIndianNumber(Number(v)), "New registrations"]} />
          <Bar dataKey="registrations" radius={[4, 4, 0, 0]} isAnimationActive={false}
            shape={(props: unknown) => {
              const p = props as { x: number; y: number; width: number; height: number; payload: { week: string } };
              return (
                <rect x={p.x} y={p.y} width={p.width} height={Math.max(p.height, 0)} rx={3}
                  fill={p.payload.week === selected ? "var(--series-2)" : "var(--series-1)"} />
              );
            }}>
            <LabelList dataKey="registrations" position="top" style={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** One campaign's daily values, one measure per chart (no dual axis). */
export function CampaignDailyChart({
  data,
  dataKey,
  label,
  money = false,
  kind = "bar",
}: {
  data: Record<string, number | string | null>[];
  dataKey: string;
  label: string;
  money?: boolean;
  kind?: "bar" | "line";
}) {
  const fmt = (v: number) => (money ? formatINRShort(v) : formatIndianNumber(v));
  const common = (
    <>
      <CartesianGrid stroke="var(--border)" vertical={false} />
      <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} minTickGap={24}
        label={{ value: "Date (IST)", position: "insideBottom", offset: -12, style: tick }} />
      <YAxis tick={tick} tickFormatter={fmt} width={60}
        label={{ value: label, angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
      <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))}
        formatter={(v) => [money ? formatINR(Number(v)) : formatIndianNumber(Number(v)), label]} />
    </>
  );
  return (
    <div className="h-56" role="img" aria-label={`Chart of ${label} per day`}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 8 }}>
            {common}
            <Bar dataKey={dataKey} fill="var(--series-1)" isAnimationActive={false} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 8 }}>
            {common}
            <Line dataKey={dataKey} stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
