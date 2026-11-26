import { clampSnapshot, type ClampResult } from "@/lib/metrics/dates";

// Pages share the snapshot through the URL: ?date=YYYY-MM-DD (and ?campaign=C02).
// Keeping it in the URL makes views linkable and lets the browser's back button work.

export type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export async function resolveSnapshot(searchParams: PageSearchParams): Promise<ClampResult & { campaign: string | null }> {
  const sp = await searchParams;
  const res = clampSnapshot(first(sp.date));
  const campaign = first(sp.campaign);
  return { ...res, campaign: campaign && /^[A-Za-z0-9_-]{1,20}$/.test(campaign) ? campaign : null };
}

/** Build a link that keeps the current snapshot date. */
export function withDate(href: string, date: string): string {
  return `${href}${href.includes("?") ? "&" : "?"}date=${date}`;
}
