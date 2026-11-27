import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDataOverview, getFieldGuide } from "@/lib/db/data-overview";
import { isDbConfigured } from "@/lib/env";
import { formatIndianNumber } from "@/lib/format";
import { FieldGuide } from "./field-guide";
import { ExportLinks, ResetPanel } from "./admin-panel";

export const metadata: Metadata = { title: "Data · CampusFest Growth Center" };

export default function DataPage() {
  return (
    <div className="space-y-6">
      <PageHero eyebrow="05 · Data · source & cleaning" title="Data">
        What was loaded from <code className="font-mono">Attendee_Dataset.xlsx</code>, what was cleaned, and what every field
        means.
      </PageHero>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <DataContent />
      </Suspense>
    </div>
  );
}

function NotConfigured() {
  return (
    <Card className="max-w-2xl border-amber-500">
      <CardHeader>
        <CardTitle>Database not connected yet</CardTitle>
        <CardDescription>
          <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> are missing from{" "}
          <code>.env.local</code>. Follow SETUP.md steps 2–4, then restart <code>npm run dev</code>.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

async function DataContent() {
  await connection(); // request time, so the env check below is never frozen at build time
  if (!isDbConfigured()) return <NotConfigured />;
  let overview, guide;
  try {
    [overview, guide] = await Promise.all([getDataOverview(), getFieldGuide()]);
  } catch (err) {
    return (
      <Card className="max-w-2xl border-destructive">
        <CardHeader>
          <CardTitle>Could not read the database</CardTitle>
          <CardDescription>
            {err instanceof Error ? err.message : String(err)}. Have the migrations been applied and the seed run? (SETUP.md
            steps 3–4.) If the Supabase project was paused, restore it from the dashboard.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const dupByTable = new Map(overview.duplicates.map((d) => [d.table_name, d]));
  const excluded = ["internal", "staff", "test"].map((t) => [t, overview.people_by_type[t] ?? 0] as const);
  const totalDupes = overview.duplicates.reduce((s, d) => s + d.duplicate_rows_ignored, 0);
  const conflicts = overview.duplicates.filter((d) => d.conflicting_ids > 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Snapshot range covered (IST)</CardDescription>
            <CardTitle>
              {overview.event ? `${overview.event.history_start} → ${overview.event.history_end}` : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs text-muted-foreground">
            <p>
              First and last dated record: {overview.date_range.first ?? "—"} → {overview.date_range.last ?? "—"}
            </p>
            <p>
            {overview.event
              ? `${overview.event.event_name}: event on 12–13 Apr 2025, ${overview.event.timezone}, ${overview.event.currency}${overview.event.fictional ? " · synthetic data" : ""}`
              : "No event row"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Duplicate rows ignored</CardDescription>
            <CardTitle>{formatIndianNumber(totalDupes)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Exact import-retry copies with the same source ID are counted once. Raw copies are kept.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Excluded from goal metrics</CardDescription>
            <CardTitle>
              {formatIndianNumber(excluded.reduce((s, [, n]) => s + n, 0))} people
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {excluded.map(([t, n]) => `${t} ${n}`).join(" · ")}. Targets count external people only (
            {formatIndianNumber(overview.people_by_type.external ?? 0)}).
          </CardContent>
        </Card>
      </div>

      {conflicts.length > 0 && (
        <Card className="border-amber-500">
          <CardHeader>
            <CardTitle>
              <Badge variant="outline" className="mr-2">
                Warning
              </Badge>
              Duplicate IDs with different content
            </CardTitle>
            <CardDescription>
              The first row for each ID was kept.{" "}
              {conflicts.map((c) => `${c.table_name}: ${c.conflicting_ids} ID(s)`).join(" · ")}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Row counts: raw vs working tables</CardTitle>
          <CardDescription>
            Raw = exact copy of the spreadsheet, never edited. Working = one row per source ID, editable in the app; all
            analytics read these.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Table</TableHead>
                <TableHead className="text-right">Raw rows</TableHead>
                <TableHead className="text-right">Working rows</TableHead>
                <TableHead className="text-right">Duplicates ignored</TableHead>
                <TableHead>Duplicated IDs</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.tables.map((t) => {
                const d = dupByTable.get(t.table);
                return (
                  <TableRow key={t.table}>
                    <TableCell className="font-mono text-xs">{t.table}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(t.raw)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatIndianNumber(t.working)}</TableCell>
                    <TableCell className="text-right tabular-nums">{d ? formatIndianNumber(d.duplicate_rows_ignored) : "—"}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground" title={d?.duplicated_ids.join(", ")}>
                      {d && d.duplicated_ids.length ? d.duplicated_ids.join(", ") : ""}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <p className="mt-2 text-xs text-muted-foreground">
            Working rows can differ from raw unique IDs once rows are added or edited in the app.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>People by type</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {Object.entries(overview.people_by_type)
                  .sort((a, b) => b[1] - a[1])
                  .map(([type, n]) => (
                    <TableRow key={type}>
                      <TableCell>
                        {type}{" "}
                        {type !== "external" && (
                          <Badge variant="secondary" className="ml-1">
                            excluded from goals
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatIndianNumber(n)}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Team members</CardTitle>
            <CardDescription>From the distinct owner_id / owner_name pairs in the data.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableBody>
                {overview.team_members.map((m) => (
                  <TableRow key={m.owner_id}>
                    <TableCell className="font-mono text-xs">{m.owner_id}</TableCell>
                    <TableCell>{m.name}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Download current data (CSV)</CardTitle>
            <CardDescription>The working tables as they are now, including any edits.</CardDescription>
          </CardHeader>
          <CardContent>
            <ExportLinks />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reset to original data</CardTitle>
            <CardDescription>
              Admin action. Restores the dataset as supplied, so every golden value matches again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResetPanel />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Field guide</CardTitle>
          <CardDescription>The meaning of every source field. The AI analyst gets this as context too.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGuide rows={guide} />
        </CardContent>
      </Card>
    </div>
  );
}
