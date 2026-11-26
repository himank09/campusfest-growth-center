"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { campaignColor } from "@/components/chart-card";
import { formatIndianNumber, formatINR, formatINRShort } from "@/lib/format";

// Shared axis styling: recessive grid and axes, readable tick text.
const tick = { fontSize: 11, fill: "var(--muted-foreground)" };
const grid = <CartesianGrid stroke="var(--border)" strokeDasharray="0" vertical={false} />;
const shortDate = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m) - 1]}`;
};
const tooltipStyle = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 },
  labelStyle: { color: "var(--foreground)", fontWeight: 600 },
};

export type RegPoint = { date: string; registrations: number; goal: number | null; pace: number | null };

/** Cumulative registrations vs the goal in effect and the pace curve (assumption). One y-axis: people. */
export function RegistrationsChart({ data }: { data: RegPoint[] }) {
  return (
    <div className="h-72" role="img" aria-label="Line chart of cumulative registrations against the registration goal and the pace curve">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 8 }}>
          {grid}
          <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} minTickGap={24}
            label={{ value: "Date (IST)", position: "insideBottom", offset: -12, style: tick }} />
          <YAxis tick={tick} tickFormatter={(v) => formatIndianNumber(v)} width={56}
            label={{ value: "Registrations (people)", angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
          <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))}
            formatter={(v, name) => [formatIndianNumber(Number(v), 0), name]} />
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="registrations" name="Cumulative registrations (actual)" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="stepAfter" dataKey="goal" name="Registration goal (target in effect)" stroke="var(--series-muted)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="pace" name="Pace curve (Assumption)" stroke="var(--series-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export type SpendRow = { date: string } & Record<string, number | string>;

/** Daily net spend stacked by campaign. Credits (negative) stack below zero. */
export function DailySpendChart({ data, campaigns }: { data: SpendRow[]; campaigns: { id: string; name: string }[] }) {
  return (
    <div className="h-72" role="img" aria-label="Stacked bar chart of daily marketing spend by campaign">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 8 }} stackOffset="sign" barCategoryGap={1}>
          {grid}
          <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} minTickGap={24}
            label={{ value: "Date (IST)", position: "insideBottom", offset: -12, style: tick }} />
          <YAxis tick={tick} tickFormatter={(v) => formatINRShort(v)} width={64}
            label={{ value: "Net spend per day (₹)", angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
          <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))}
            formatter={(v, name) => [formatINR(Number(v)), name]} />
          <Legend verticalAlign="top" height={40} wrapperStyle={{ fontSize: 12 }} />
          {campaigns.map((c, i) => (
            <Bar key={c.id} dataKey={c.id} name={c.name} stackId="spend" fill={campaignColor(c.id, i)} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type CumSpendPoint = { date: string; spend: number; budget: number | null };

/** Cumulative spend vs the budget in effect (steps up when a new target version starts). */
export function CumulativeSpendChart({ data }: { data: CumSpendPoint[] }) {
  return (
    <div className="h-72" role="img" aria-label="Line chart of cumulative spend against the budget">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 20, left: 8 }}>
          {grid}
          <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} minTickGap={24}
            label={{ value: "Date (IST)", position: "insideBottom", offset: -12, style: tick }} />
          <YAxis tick={tick} tickFormatter={(v) => formatINRShort(v)} width={64}
            label={{ value: "Rupees (₹)", angle: -90, position: "insideLeft", style: { ...tick, textAnchor: "middle" } }} />
          <Tooltip {...tooltipStyle} labelFormatter={(l) => shortDate(String(l))}
            formatter={(v, name) => [formatINR(Number(v)), name]} />
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="spend" name="Cumulative net spend" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="stepAfter" dataKey="budget" name="Budget (target in effect)" stroke="var(--series-muted)" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
