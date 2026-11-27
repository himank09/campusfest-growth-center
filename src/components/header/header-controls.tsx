"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertTriangleIcon } from "lucide-react";
import { clampSnapshot, DEFAULT_SNAPSHOT, HISTORY_END, HISTORY_START } from "@/lib/metrics/dates";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Measure" },
  { href: "/campaigns", label: "Diagnose" },
  { href: "/decide", label: "Decide" },
  { href: "/manage", label: "Manage" },
  { href: "/analyst", label: "AI Analyst" },
  { href: "/data", label: "Data" },
];

/** Main navigation. Links keep the selected snapshot date. */
export function AppNav() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const date = sp.get("date");
  return (
    <nav aria-label="Main" className="flex flex-wrap gap-1 font-mono text-[0.75rem] tracking-[0.12em] uppercase">
      {NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={date ? `${item.href}?date=${date}` : item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-3.5 py-2 transition-colors hover:bg-foreground/5 hover:text-foreground",
              active ? "bg-foreground text-background hover:bg-foreground hover:text-background" : "text-foreground/65",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Snapshot date picker. The date lives in the URL (?date=), so every page and link shares it. */
export function SnapshotPicker() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const raw = sp.get("date");
  const { date, notice } = clampSnapshot(raw);
  const [pending, startTransition] = useTransition();

  function go(next: string) {
    const params = new URLSearchParams(sp.toString());
    if (!next || next === DEFAULT_SNAPSHOT) params.delete("date");
    else params.set("date", clampSnapshot(next).date);
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="snapshot-date" className="eyebrow pl-2" title="Every number is as of the end of this day, IST">
        Snapshot <span className="sr-only">(end of day, IST)</span>
      </label>
      <input
        id="snapshot-date"
        type="date"
        min={HISTORY_START}
        max={HISTORY_END}
        value={date}
        onChange={(e) => e.target.value && go(e.target.value)}
        className="h-8 rounded-full border-0 bg-background px-3 font-mono text-xs tabular-nums ring-1 ring-foreground/10"
        aria-describedby={notice ? "snapshot-notice" : undefined}
      />
      {date !== DEFAULT_SNAPSHOT && (
        <button type="button" onClick={() => go(DEFAULT_SNAPSHOT)} className="eyebrow underline underline-offset-4 hover:text-foreground">
          Latest
        </button>
      )}
      {pending && <span className="text-xs text-muted-foreground">Loading…</span>}
      {notice && (
        <span id="snapshot-notice" role="status" className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
          <AlertTriangleIcon className="size-3.5" aria-hidden /> {notice}
        </span>
      )}
    </div>
  );
}

/** Who is making changes. Stored in a cookie so edits and tasks record the actor. */
export function ActorPicker({ team, initial }: { team: { owner_id: string; name: string }[]; initial: string | null }) {
  const [actor, setActor] = useState(initial ?? "");
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor="actor" className="eyebrow pl-1">
        You are
      </label>
      <select
        id="actor"
        value={actor}
        onChange={(e) => {
          setActor(e.target.value);
          document.cookie = `actor=${encodeURIComponent(e.target.value)}; path=/; max-age=31536000; samesite=lax`;
        }}
        className="h-8 rounded-full border-0 bg-background px-3 text-xs ring-1 ring-foreground/10"
      >
        <option value="">Choose…</option>
        {team.map((m) => (
          <option key={m.owner_id} value={m.name}>
            {m.name}
          </option>
        ))}
      </select>
    </div>
  );
}
