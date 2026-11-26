// Number formatting helpers used everywhere in the UI and in chatbot answers.
// Indian grouping: the last 3 digits, then groups of 2 (2,74,000 not 274,000).

const EMPTY = "—";

function isUsable(n: number | null | undefined): n is number {
  // Treat null, NaN and ±Infinity as "no value" so the UI shows "—" instead of
  // "NaN" or "Infinity" (for example, cost per visitor when visitors = 0).
  return typeof n === "number" && Number.isFinite(n);
}

/** 274000 → "2,74,000". Rounds to `decimals` places (default 0). */
export function formatIndianNumber(n: number | null | undefined, decimals = 0): string {
  if (!isUsable(n)) return EMPTY;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

/** 274000 → "₹2,74,000". Negative values (vendor credits) → "−₹1,000". */
export function formatINR(n: number | null | undefined, decimals = 0): string {
  if (!isUsable(n)) return EMPTY;
  const body = formatIndianNumber(Math.abs(n), decimals);
  return n < 0 ? `−₹${body}` : `₹${body}`;
}

/** Short form for KPI cards: 274000 → "₹2.74L", 12500000 → "₹1.25Cr", 950 → "₹950". */
export function formatINRShort(n: number | null | undefined): string {
  if (!isUsable(n)) return EMPTY;
  const sign = n < 0 ? "−" : "";
  const abs = Math.abs(n);
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  return `${sign}₹${formatIndianNumber(abs)}`;
}

/** 0.875 → "87.5%". Takes a ratio, not a percentage. */
export function formatPercent(ratio: number | null | undefined, decimals = 1): string {
  if (!isUsable(ratio)) return EMPTY;
  return `${(ratio * 100).toFixed(decimals)}%`;
}

/** Division that never produces NaN/Infinity: returns null when the denominator is 0. */
export function safeDivide(numerator: number, denominator: number): number | null {
  if (!denominator || !Number.isFinite(numerator) || !Number.isFinite(denominator)) return null;
  return numerator / denominator;
}

function trim(x: number): string {
  // 2.74 stays 2.74, 3.00 becomes 3
  return x.toFixed(2).replace(/\.?0+$/, "");
}
