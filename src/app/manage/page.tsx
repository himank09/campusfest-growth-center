import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CampaignsPanel, type CampaignRecord } from "@/components/manage/campaigns-panel";
import { DailyEditor, type DailyRecord } from "@/components/manage/daily-editor";
import {
  AssumptionsPanel,
  RegistrationPanel,
  TargetsPanel,
  type AssumptionRecord,
  type RegistrationLookup,
  type TargetRecord,
} from "@/components/manage/plans-panel";
import { TasksPanel, type Task } from "@/components/manage/tasks-panel";
import { NotConfigured, PageSkeleton } from "@/components/page-states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getDb } from "@/lib/db/server";
import { isDbConfigured } from "@/lib/env";
import { first, type PageSearchParams } from "@/lib/snapshot";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Manage · CampusFest Growth Center" };

const TABS = [
  ["tasks", "Tasks"],
  ["campaigns", "Campaigns"],
  ["daily", "Daily metrics"],
  ["targets", "Targets & assumptions"],
  ["registrations", "Registration status"],
  ["log", "Change log"],
] as const;
type Tab = (typeof TABS)[number][0];

export default function ManagePage({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <div className="space-y-4">
      <PageHero eyebrow="04 · Manage · execution" title="Manage">
        Campaigns, tasks, daily metrics, targets and assumptions. Every change is validated, recorded in the change log with
        your name (pick it in the header), and immediately reflected in every dashboard and the AI analyst.
      </PageHero>
      <Suspense fallback={<PageSkeleton />}>
        <ManageContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function todayIst() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

async function ManageContent({ searchParams }: { searchParams: PageSearchParams }) {
  await connection();
  // Checked at REQUEST time (after connection()), never baked into the static shell at build time.
  if (!isDbConfigured()) return <NotConfigured />;
  const sp = await searchParams;
  const tab = (TABS.some(([k]) => k === first(sp.tab)) ? first(sp.tab) : "tasks") as Tab;
  const db = getDb();

  // Errors here are caught by app/error.tsx (a React error boundary) with a retry button.
  let body: React.ReactNode;
  {
    const [{ data: team }, { data: campaigns }] = await Promise.all([
      db.from("team_members").select("owner_id, name").eq("active", true).order("owner_id"),
      db.from("campaigns").select("*").order("campaign_id"),
    ]);
    const teamOpts = (team ?? []).map((t) => ({ id: t.owner_id, name: t.name }));
    const campOpts = (campaigns ?? []).filter((c) => !c.archived_at).map((c) => ({ id: c.campaign_id, name: c.campaign_name }));

    if (tab === "tasks") {
      const { data: tasks, error } = await db.from("tasks").select("*").order("due_date").limit(1000);
      if (error) throw new Error(error.message);
      // Prefill from a recommendation link: /manage?tab=tasks&new=1&title=...&campaign=...&owner=...
      const prefill =
        first(sp.new) === "1"
          ? {
              title: (first(sp.title) ?? "").slice(0, 200),
              description: (first(sp.description) ?? "").slice(0, 4000),
              campaign_id: first(sp.campaign) ?? null,
              owner_id: first(sp.owner) ?? "",
              due_date: first(sp.due) ?? "",
              priority: (["low", "medium", "high"].includes(first(sp.priority) ?? "") ? first(sp.priority) : "medium") as Task["priority"],
            }
          : null;
      body = <TasksPanel tasks={(tasks ?? []) as Task[]} team={teamOpts} campaigns={campOpts} today={todayIst()} prefill={prefill} />;
    } else if (tab === "campaigns") {
      body = <CampaignsPanel campaigns={(campaigns ?? []) as CampaignRecord[]} team={teamOpts} />;
    } else if (tab === "daily") {
      const all = (campaigns ?? []) as CampaignRecord[];
      const selected = first(sp.campaign) && all.some((c) => c.campaign_id === first(sp.campaign)) ? first(sp.campaign)! : all[0]?.campaign_id;
      const { data: rows, error } = selected
        ? await db.from("daily_marketing").select("*").eq("campaign_id", selected).order("activity_date", { ascending: false })
        : { data: [], error: null };
      if (error) throw new Error(error.message);
      body = (
        <div className="space-y-3">
          <nav aria-label="Campaign" className="flex flex-wrap gap-1">
            {all.map((c) => (
              <Link
                key={c.campaign_id}
                href={`/manage?tab=daily&campaign=${c.campaign_id}`}
                aria-current={c.campaign_id === selected ? "page" : undefined}
                className={cn("rounded-md border px-2 py-1 text-sm", c.campaign_id === selected ? "bg-muted font-medium" : "text-muted-foreground")}
              >
                {c.campaign_name}
              </Link>
            ))}
          </nav>
          {selected ? <DailyEditor campaignId={selected} rows={(rows ?? []) as DailyRecord[]} /> : <p>No campaigns.</p>}
        </div>
      );
    } else if (tab === "targets") {
      const [{ data: targets }, { data: assumptions }] = await Promise.all([
        db.from("targets").select("*").order("effective_at"),
        db.from("assumptions").select("*").order("key"),
      ]);
      body = (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Targets</CardTitle>
            </CardHeader>
            <CardContent>
              <TargetsPanel targets={(targets ?? []) as TargetRecord[]} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Assumptions</CardTitle>
              <CardDescription>Decision rules are edited on the Decide page.</CardDescription>
            </CardHeader>
            <CardContent>
              <AssumptionsPanel assumptions={((assumptions ?? []) as AssumptionRecord[]).map((a) => ({ ...a, value: Number(a.value) }))} />
            </CardContent>
          </Card>
        </div>
      );
    } else if (tab === "registrations") {
      const q = (first(sp.reg) ?? "").trim().toUpperCase().slice(0, 40);
      let found: RegistrationLookup = null;
      if (q) {
        const { data: reg } = await db.from("registrations").select("registration_id, person_id, campaign_id, registered_at").eq("registration_id", q).maybeSingle();
        if (reg) {
          const [{ data: person }, { data: history }] = await Promise.all([
            db.from("people").select("person_name, person_type").eq("person_id", reg.person_id).single(),
            db.from("registration_history").select("history_id, effective_at, status, origin").eq("registration_id", q).order("effective_at").order("history_id"),
          ]);
          found = { registration: { ...reg, person_name: person?.person_name ?? "", person_type: person?.person_type ?? "" }, history: history ?? [] };
        }
      }
      body = <RegistrationPanel found={found} query={q} />;
    } else {
      const table = first(sp.table);
      let query = db.from("change_log").select("*").order("at", { ascending: false }).limit(200);
      if (table) query = query.eq("table_name", table);
      const { data: log, error } = await query;
      if (error) throw new Error(error.message);
      body = <ChangeLog rows={log ?? []} table={table ?? null} />;
    }
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Manage sections" className="flex flex-wrap gap-1 rounded-full bg-card/80 p-1 font-mono text-[0.75rem] tracking-[0.1em] uppercase ring-1 ring-foreground/8 w-fit max-w-full">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={`/manage?tab=${k}`}
            aria-current={k === tab ? "page" : undefined}
            className={cn("rounded-full px-3.5 py-2 transition-colors", k === tab ? "bg-foreground text-background" : "text-foreground/65 hover:bg-foreground/5")}
          >
            {label}
          </Link>
        ))}
      </nav>
      {body}
    </div>
  );
}

type LogRow = { id: number; table_name: string; row_id: string; field: string | null; old_value: string | null; new_value: string | null; actor: string | null; at: string };

function ChangeLog({ rows, table }: { rows: LogRow[]; table: string | null }) {
  const tables = ["tasks", "campaigns", "daily_marketing", "targets", "assumptions", "decision_rules", "registration_history", "*"];
  const short = (s: string | null) => (s === null ? "—" : s.length > 80 ? `${s.slice(0, 80)}…` : s);
  return (
    <div className="space-y-3">
      <nav aria-label="Filter by table" className="flex flex-wrap gap-1 text-sm">
        <Link href="/manage?tab=log" className={cn("rounded-md border px-2 py-0.5", !table && "bg-muted font-medium")}>
          All
        </Link>
        {tables.map((t) => (
          <Link key={t} href={`/manage?tab=log&table=${encodeURIComponent(t)}`} className={cn("rounded-md border px-2 py-0.5", table === t && "bg-muted font-medium")}>
            {t === "*" ? "resets" : t}
          </Link>
        ))}
      </nav>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When (IST)</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>Table</TableHead>
            <TableHead>Row</TableHead>
            <TableHead>Field</TableHead>
            <TableHead>Old</TableHead>
            <TableHead>New</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap text-xs">
                {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(r.at))}
              </TableCell>
              <TableCell>{r.actor ?? "—"}</TableCell>
              <TableCell className="font-mono text-xs">{r.table_name}</TableCell>
              <TableCell className="font-mono text-xs">{r.row_id}</TableCell>
              <TableCell className="font-mono text-xs">{r.field}</TableCell>
              <TableCell className="max-w-xs truncate text-xs" title={r.old_value ?? ""}>
                {short(r.old_value)}
              </TableCell>
              <TableCell className="max-w-xs truncate text-xs" title={r.new_value ?? ""}>
                {short(r.new_value)}
              </TableCell>
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                No changes recorded yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">Latest 200 entries.</p>
    </div>
  );
}
