// Snapshot date helpers. Pure functions (no database), safe on client and server.
//
// A "snapshot date" is an IST calendar date "YYYY-MM-DD". It means the END of that
// day in IST: D 23:59:59.999 +05:30. All date maths here is done on plain date strings
// or with explicit +05:30 offsets, never with the server's local time zone (Vercel = UTC).

export const EVENT_TZ = "Asia/Kolkata";

// Covered history from the Event sheet (history_start / history_end).
// The UI clamps the snapshot picker to this range and warns outside it.
export const HISTORY_START = "2025-01-15";
export const HISTORY_END = "2025-04-20";
export const DEFAULT_SNAPSHOT = HISTORY_END; // the latest data date

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** "2025-04-12" → "2025-04-12T23:59:59.999+05:30" (matches SQL fn_snapshot_ts). */
export function snapshotTs(date: string): string {
  if (!isIsoDate(date)) throw new Error(`Invalid snapshot date: ${date}`);
  return `${date}T23:59:59.999+05:30`;
}

/** The IST calendar date an instant falls on. */
export function istDate(instant: Date | string): string {
  const d = typeof instant === "string" ? new Date(instant) : instant;
  return new Intl.DateTimeFormat("en-CA", { timeZone: EVENT_TZ }).format(d);
}

/** Add whole days to a date string (calendar arithmetic, no time zone involved). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type ClampResult = { date: string; clamped: boolean; notice: string | null };

/**
 * Turns user input into a valid snapshot date inside the covered range.
 * Missing/invalid → the default (latest data date). Outside the range → clamped, with a notice.
 */
export function clampSnapshot(input: string | null | undefined): ClampResult {
  if (!input || !isIsoDate(input)) {
    return {
      date: DEFAULT_SNAPSHOT,
      clamped: Boolean(input),
      notice: input ? `"${input}" is not a valid date; showing ${DEFAULT_SNAPSHOT}.` : null,
    };
  }
  if (input < HISTORY_START) {
    return { date: HISTORY_START, clamped: true, notice: `No data before ${HISTORY_START}; showing ${HISTORY_START}.` };
  }
  if (input > HISTORY_END) {
    return { date: HISTORY_END, clamped: true, notice: `Data ends on ${HISTORY_END}; showing ${HISTORY_END}.` };
  }
  return { date: input, clamped: false, notice: null };
}
