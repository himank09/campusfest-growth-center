import "server-only";
import { connection } from "next/server";
import { getDb } from "@/lib/db/server";

export type DataOverview = {
  tables: { table: string; raw: number; working: number }[];
  duplicates: {
    table_name: string;
    raw_rows: number;
    unique_ids: number;
    duplicate_rows_ignored: number;
    conflicting_ids: number;
    duplicated_ids: string[];
  }[];
  people_by_type: Record<string, number>;
  team_members: { owner_id: string; name: string; active: boolean; origin: string }[];
  event: {
    event_name: string;
    history_start: string;
    history_end: string;
    event_starts_at: string;
    event_ends_at: string;
    timezone: string;
    currency: string;
    fictional: boolean;
  } | null;
  date_range: { first: string | null; last: string | null };
  last_changed_at: string | null;
};

export type FieldGuideRow = { id: number; source_table: string; field: string; data_type: string | null; meaning: string | null };

// Always read at request time (connection()), never from a build-time cache:
// edits made in the app must show up immediately.
export async function getDataOverview(): Promise<DataOverview> {
  await connection();
  const { data, error } = await getDb().rpc("fn_data_overview");
  if (error) throw new Error(`fn_data_overview failed: ${error.message}`);
  return data as DataOverview;
}

export async function getFieldGuide(): Promise<FieldGuideRow[]> {
  await connection();
  const { data, error } = await getDb().from("field_guide").select("*").order("id");
  if (error) throw new Error(`field_guide read failed: ${error.message}`);
  return data as FieldGuideRow[];
}
