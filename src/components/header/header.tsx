import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/env";
import { getLastChangedAt, getTeamMembers } from "@/lib/metrics";
import { ActorPicker, AppNav, SnapshotPicker } from "./header-controls";

export function Header() {
  return (
    <header className="glass sticky top-0 z-40 border-b border-foreground/5">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="CampusFest Growth Center, home">
          <Mark />
          <span className="leading-none">
            <span className="block font-mono text-[0.8125rem] font-medium tracking-[0.14em] uppercase">CampusFest/25</span>
            <span className="eyebrow mt-0.5 block text-[0.625rem]">Growth Center</span>
          </span>
        </Link>
        <Suspense fallback={<div className="h-9 w-96" />}>
          <AppNav />
        </Suspense>
        <div className="ml-auto flex flex-wrap items-center gap-2 rounded-full bg-background/60 px-2 py-1.5 ring-1 ring-foreground/8">
          <Suspense fallback={<div className="h-8 w-64" />}>
            <SnapshotPicker />
          </Suspense>
          <Suspense fallback={<div className="h-8 w-40" />}>
            <HeaderData />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

/** Brand mark: three concentric arcs (echoing the page heroes). */
function Mark() {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className="size-8 text-foreground">
      <circle cx="16" cy="16" r="15" fill="currentColor" />
      <circle cx="16" cy="16" r="10" fill="none" stroke="var(--background)" strokeWidth="1.25" />
      <circle cx="16" cy="16" r="5.5" fill="none" stroke="var(--background)" strokeWidth="1.25" />
      <circle cx="16" cy="16" r="1.75" fill="var(--background)" />
    </svg>
  );
}

async function HeaderData() {
  await connection();
  if (!isDbConfigured()) return null;
  const [team, lastChanged, jar] = await Promise.all([
    getTeamMembers().catch(() => []),
    getLastChangedAt().catch(() => null),
    cookies(),
  ]);
  const actor = jar.get("actor")?.value ?? null;
  return (
    <>
      <ActorPicker team={team.filter((t) => t.active)} initial={actor ? decodeURIComponent(actor) : null} />
      <span className="hidden pr-2 font-mono text-[0.6875rem] text-muted-foreground xl:inline" title="Time of the latest edit recorded in the change log">
        Data last changed:{" "}
        {lastChanged
          ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(
              new Date(lastChanged),
            ) + " IST"
          : "—"}
      </span>
    </>
  );
}
