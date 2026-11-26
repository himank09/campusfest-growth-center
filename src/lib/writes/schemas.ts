// Input validation for every write (zod). Shared by server actions and client forms,
// so the browser shows the same rules the server enforces.
import { z } from "zod";
import { isIsoDate } from "@/lib/metrics/dates";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "Invalid ID");
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((s) => isIsoDate(s), "Not a real date");
/** A wall-clock time in IST from <input type="datetime-local">: "2025-04-01T09:00". */
const istDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "Use date and time")
  .refine((s) => isIsoDate(s.slice(0, 10)) && Number(s.slice(11, 13)) < 24 && Number(s.slice(14, 16)) < 60, "Not a real date/time");
const count = z.coerce.number().int("Whole numbers only").min(0, "Cannot be negative").max(100_000_000);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `At most ${max} characters`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const TASK_STATUSES = ["todo", "in_progress", "blocked", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export const CAMPAIGN_STATUSES = ["planned", "active", "paused", "ended"] as const;
export const REG_STATUSES = ["interested", "confirmed", "cancelled", "waitlisted"] as const;

export const TaskInput = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "At most 200 characters"),
  description: optionalText(4000),
  campaign_id: id.nullable().optional().transform((v) => v ?? null),
  owner_id: id.min(1, "Owner is required"),
  due_date: isoDate,
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
});
export type TaskInput = z.input<typeof TaskInput>;
export const TaskPatch = TaskInput.partial();

export const CampaignInput = z.object({
  campaign_name: z.string().trim().min(1, "Name is required").max(100),
  channel: z.string().trim().min(1, "Channel is required").max(50),
  target_audience: optionalText(500),
  objective: optionalText(500),
  owner_id: id,
  planned_start_at: isoDate.nullable().optional().transform((v) => v ?? null),
  planned_end_at: isoDate.nullable().optional().transform((v) => v ?? null),
  status: z.enum(CAMPAIGN_STATUSES).default("planned"),
  planned_budget_inr: z.coerce.number().int().min(0, "Cannot be negative").max(1e9).nullable().optional().transform((v) => v ?? null),
});
export type CampaignInput = z.input<typeof CampaignInput>;
export const CampaignPatch = CampaignInput.partial();

export const DailyInput = z.object({
  campaign_id: id,
  activity_date: isoDate,
  impressions: count,
  clicks: count,
  reported_reach: count,
  landing_page_sessions: count,
  registration_starts: count,
  // Net spend may be negative (vendor credit).
  marketing_spend_inr: z.coerce.number().int("Whole rupees only").min(-1e8).max(1e8),
  platform: optionalText(100),
});
export type DailyInput = z.input<typeof DailyInput>;
export const DailyPatch = DailyInput.omit({ campaign_id: true }).partial();

export const TargetInput = z.object({
  effective_at: istDateTime,
  target_version: z.string().trim().min(1, "Name the version").max(100),
  identified_external_people_goal: count,
  registration_goal: count,
  unique_external_visitors_goal: count,
  marketing_budget_inr: count,
});
export type TargetInput = z.input<typeof TargetInput>;

export const AssumptionUpdate = z.object({
  key: z.string().regex(/^[A-Za-z0-9_]{1,60}$/),
  value: z.coerce.number().finite(),
});

export const StatusVersionInput = z.object({
  registration_id: id,
  status: z.enum(REG_STATUSES),
  effective_at: istDateTime,
});
export type StatusVersionInput = z.input<typeof StatusVersionInput>;

/** "2025-04-01T09:00" (IST wall clock) → "2025-04-01T09:00:00+05:30". */
export function istToTimestamp(local: string): string {
  return `${local.length === 16 ? `${local}:00` : local}+05:30`;
}

/** First validation message per field, for showing next to inputs. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "_");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
