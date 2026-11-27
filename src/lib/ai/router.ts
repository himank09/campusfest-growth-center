// Keyword router: which tools the server runs BEFORE calling the model, so the evidence is
// already in the prompt. Saves model requests (free-tier quota) and keeps smaller models from
// answering without the right data. The model can still call any tool itself.

const ROUTES: [RegExp, string][] = [
  [/brochure|e-?mail|nurture|engag|question|opt.?out|caus|lift|associat/i, "get_engagement_effects"],
  [/week|drop|fell|fall|rose|rise|trend|spike|dip|why did/i, "get_weekly_change"],
  [/budget|target|goal|plan|version/i, "get_targets_history"],
  [/pace|on track|behind|ahead/i, "get_pace"],
  [/waitlist|cancel|status|interested|confirmed|no.?show/i, "get_status_breakdown"],
  [/recommend|should (we|i)|scale|stop|cut|not working|isn't working|priorit|decision|what to do|invest|reallocat/i, "get_decisions"],
];

/** Questions about things the data doesn't contain → the exact coverage statement for that topic. */
export const COVERAGE_ROUTES: [RegExp, string][] = [
  [/sponsor|beardo|brand partner/i, "sponsors"],
  [/revenue|ticket|price|sales|income|profit/i, "revenue"],
  [/gender|\bage\b|ages|demograph|male|female|city|cities/i, "demographics"],
  [/which college|what college|institution|universit/i, "colleges"],
  [/unique (people|users|individuals)?\s*(did|were)?.*reach|reach(ed)? unique|unique reach/i, "unique_reach"],
  [/next year|20(2[6-9]|3\d)|mumbai|delhi|bangalore|bengaluru|another city|other cit/i, "future_or_other_places"],
];

export function coverageTopics(message: string): string[] {
  return COVERAGE_ROUTES.filter(([re]) => re.test(message)).map(([, t]) => t);
}

/** Always: overview, campaign table, attendance. Plus whatever the question's keywords call for. */
export function pickPreloads(message: string): string[] {
  const out = ["get_overview", "compare_campaigns", "get_attendance_detail"];
  for (const [re, tool] of ROUTES) if (re.test(message) && !out.includes(tool)) out.push(tool);
  return out;
}


const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/**
 * A date named in the question ("as of 28 Feb", "on 1 March", "March 14", "2025-02-28"),
 * as YYYY-MM-DD in 2025, or null. Used to pre-load facts for THAT date, so an earlier-date
 * question never sees later numbers.
 */
export function dateInQuestion(message: string): string | null {
  // Only "as of / on / by / until / till / at (the) end of <date>" means "a snapshot at that date".
  // "week of 3 March", "since 1 March" or "from ... to ..." describe periods, not snapshots.
  const lead = /\b(?:as of|as at|on|by|until|till|at the end of|end of)\s+(.{0,25})/i.exec(message);
  if (!lead) return null;
  message = lead[1];
  const iso = /\b(2025-\d{2}-\d{2})\b/.exec(message);
  if (iso) return iso[1];
  const m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.exec(message);
  const n = m ? null : /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i.exec(message);
  const day = m ? Number(m[1]) : n ? Number(n[2]) : null;
  const mon = m ? MONTHS[m[2].toLowerCase()] : n ? MONTHS[n[1].toLowerCase()] : null;
  if (!day || !mon || day > 31) return null;
  const d = `2025-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const t = new Date(`${d}T00:00:00Z`);
  return Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== d ? null : d;
}
