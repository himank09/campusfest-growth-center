"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** "All campaigns" or one campaign, stored in the URL as ?campaign=. */
export function CampaignFilter({
  campaigns,
  value,
  includeWalkIns = false,
}: {
  campaigns: { id: string; name: string }[];
  value: string | null;
  includeWalkIns?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="eyebrow">Show</span>
      <select
        value={value ?? ""}
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          if (e.target.value) p.set("campaign", e.target.value);
          else p.delete("campaign");
          router.push(`${pathname}?${p.toString()}`, { scroll: false });
        }}
        className="h-9 rounded-full border-0 bg-background px-3 text-sm ring-1 ring-foreground/12"
      >
        <option value="">All campaigns</option>
        {campaigns.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        {includeWalkIns && <option value="UNATTRIBUTED">Unattributed / walk-in</option>}
      </select>
    </label>
  );
}
