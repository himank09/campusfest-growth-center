"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Choose which week the trend explainer describes (?week=YYYY-MM-DD, a Monday). */
export function WeekPicker({ weeks, value }: { weeks: string[]; value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Week starting</span>
      <select
        value={value}
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          p.set("week", e.target.value);
          router.push(`${pathname}?${p.toString()}`, { scroll: false });
        }}
        className="h-8 rounded-md border bg-background px-2 tabular-nums"
      >
        {weeks.map((w) => (
          <option key={w} value={w}>
            {w}
          </option>
        ))}
      </select>
    </label>
  );
}
