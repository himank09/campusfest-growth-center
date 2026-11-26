import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { isDbConfigured } from "@/lib/env";
import { getLastChangedAt, getTeamMembers } from "@/lib/metrics";
import { ActorPicker, AppNav, SnapshotPicker } from "./header-controls";

export function Header() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span className="font-semibold">CampusFest 2025 · Growth Center</span>
        <Suspense fallback={<div className="h-7 w-96" />}>
          <AppNav />
        </Suspense>
        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
          <Suspense fallback={<div className="h-8 w-64" />}>
            <SnapshotPicker />
          </Suspense>
          {isDbConfigured() && (
            <Suspense fallback={<div className="h-8 w-40" />}>
              <HeaderData />
            </Suspense>
          )}
        </div>
      </div>
    </header>
  );
}

async function HeaderData() {
  await connection();
  const [team, lastChanged, jar] = await Promise.all([
    getTeamMembers().catch(() => []),
    getLastChangedAt().catch(() => null),
    cookies(),
  ]);
  const actor = jar.get("actor")?.value ?? null;
  return (
    <>
      <ActorPicker team={team.filter((t) => t.active)} initial={actor ? decodeURIComponent(actor) : null} />
      <span className="text-xs text-muted-foreground" title="Time of the latest edit recorded in the change log">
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
