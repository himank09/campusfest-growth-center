// First line of defence for the chatbot's query_data tool (the database enforces the
// same rules again with a read-only role). Pure function so it can be unit-tested.

export const QUERYABLE_VIEWS = [
  "v_campaigns",
  "v_daily_marketing",
  "v_people",
  "v_interactions",
  "v_registrations",
  "v_registration_history",
  "v_checkins",
  "v_targets",
  "v_tasks",
  "v_team_members",
  "v_assumptions",
  "v_change_log",
] as const;

const FORBIDDEN =
  /\b(insert|update|delete|merge|drop|alter|create|grant|revoke|truncate|copy|call|do|execute|prepare|set|reset|vacuum|analyze|comment|lock|listen|notify|refresh|reindex|cluster|security|pg_sleep|dblink|lo_import|lo_export)\b/i;

export function checkSql(sql: string): { ok: true; sql: string } | { ok: false; error: string } {
  const q = sql.trim().replace(/;\s*$/, "");
  if (!q) return { ok: false, error: "Empty query." };
  if (q.length > 2000) return { ok: false, error: "Query too long." };
  if (q.includes(";")) return { ok: false, error: "Only one statement is allowed." };
  if (!/^\s*(select|with)\s/i.test(q)) return { ok: false, error: "Only SELECT queries are allowed." };
  if (FORBIDDEN.test(q)) return { ok: false, error: "Statement contains a disallowed keyword." };
  if (/(pg_|information_schema|\braw_|\bfn_|\bauth\.|\bstorage\.|\bchat_|\bai_actions)/i.test(q))
    return { ok: false, error: "Only the whitelisted v_* views can be queried." };
  // Every table referenced after FROM/JOIN must be a whitelisted view (or a CTE name).
  const ctes = [...q.matchAll(/\b([a-z_][a-z0-9_]*)\s+as\s*\(/gi)].map((m) => m[1].toLowerCase());
  for (const m of q.matchAll(/\b(?:from|join)\s+([a-z_][a-z0-9_."]*)/gi)) {
    const name = m[1].replace(/"/g, "").replace(/^public\./i, "").toLowerCase();
    if (!(QUERYABLE_VIEWS as readonly string[]).includes(name) && !ctes.includes(name)) {
      return { ok: false, error: `"${name}" is not queryable. Use one of: ${QUERYABLE_VIEWS.join(", ")}.` };
    }
  }
  return { ok: true, sql: q };
}
