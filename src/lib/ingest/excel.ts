import ExcelJS from "exceljs";

// Reads data/Attendee_Dataset.xlsx into plain typed rows, one array per sheet.
// Used by the seed script (to load Postgres) and by tests (to check the file itself).
//
// TIME ZONES, the one tricky part:
// The spreadsheet stores IST wall-clock times with no offset (e.g. "2025-04-12 23:30").
// ExcelJS hands those back as a JS Date whose *UTC* fields equal that wall-clock time
// (2025-04-12T23:30:00Z). That is 5h30m too late. The real instant is 23:30 IST = 18:00 UTC.
// So every datetime cell is shifted back by 5h30m and stored as an ISO string with +05:30.

export const IST_OFFSET_MINUTES = 330;

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

/** Excel IST wall-clock Date → ISO timestamp string with an explicit +05:30 offset. */
export function excelDateToIstIso(d: Date): string {
  // The UTC fields of d are the IST wall-clock fields; just format them with +05:30.
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return (
    `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+05:30`
  );
}

/** Excel date-only cell → "YYYY-MM-DD" (an IST calendar date). */
export function excelDateToIsoDate(d: Date): string {
  return excelDateToIstIso(d).slice(0, 10);
}

// Columns that hold a calendar date (no time). Everything else that is a Date is a timestamp.
const DATE_ONLY_COLUMNS = new Set(["activity_date", "history_start", "history_end"]);

function normaliseCell(column: string, value: ExcelJS.CellValue): Cell {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return DATE_ONLY_COLUMNS.has(column) ? excelDateToIsoDate(value) : excelDateToIstIso(value);
  }
  if (typeof value === "string") {
    const t = value.trim();
    return t === "" ? null : t;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  // Rich text / hyperlink / formula cells: take their displayed text or cached result.
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((r) => r.text).join("").trim() || null;
    if ("text" in value && typeof value.text === "string") return value.text.trim() || null;
    if ("result" in value) return normaliseCell(column, value.result as ExcelJS.CellValue);
  }
  throw new Error(`Unsupported cell value in column "${column}": ${JSON.stringify(value)}`);
}

/** Sheet name in the workbook → short key used in code and table names. */
export const SHEETS = {
  "Read me": "readme",
  "Field guide": "field_guide",
  Event: "event",
  Targets: "targets",
  Campaigns: "campaigns",
  "Daily Marketing": "daily_marketing",
  People: "people",
  "Interest and Engagement": "interactions",
  Registrations: "registrations",
  "Registration History": "registration_history",
  "Check-ins": "checkins",
} as const;

export type SheetKey = (typeof SHEETS)[keyof typeof SHEETS];

/** Each row also carries `_row_number`: its 1-based position among data rows in the sheet. */
export type Workbook = Record<SheetKey, (Row & { _row_number: number })[]>;

export async function readWorkbook(path: string): Promise<Workbook> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(path);
  const out = {} as Workbook;

  for (const [sheetName, key] of Object.entries(SHEETS) as [string, SheetKey][]) {
    const ws = wb.getWorksheet(sheetName);
    if (!ws) throw new Error(`Sheet "${sheetName}" not found in ${path}`);

    const header = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1).map((h) => String(h ?? "").trim());
    const rows: (Row & { _row_number: number })[] = [];

    for (let r = 2; r <= ws.rowCount; r++) {
      const values = (ws.getRow(r).values as ExcelJS.CellValue[]).slice(1);
      const row: Row = {};
      let empty = true;
      header.forEach((col, i) => {
        if (!col) return;
        const v = normaliseCell(col, values[i]);
        if (v !== null) empty = false;
        row[col] = v;
      });
      // Sheets are padded to 1,000 rows with blanks; skip fully empty rows.
      if (!empty) rows.push({ ...row, _row_number: rows.length + 1 });
    }
    out[key] = rows;
  }
  return out;
}
