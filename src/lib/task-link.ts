// Builds a link to the task form, pre-filled from a recommendation ("Create task from this recommendation").
export function taskHref(p: {
  title: string;
  description?: string;
  campaignId?: string | null;
  ownerId?: string | null;
  priority?: "low" | "medium" | "high";
  due?: string;
}): string {
  const q = new URLSearchParams({ tab: "tasks", new: "1", title: p.title.slice(0, 200) });
  if (p.description) q.set("description", p.description.slice(0, 1500));
  if (p.campaignId) q.set("campaign", p.campaignId);
  if (p.ownerId) q.set("owner", p.ownerId);
  if (p.priority) q.set("priority", p.priority);
  if (p.due) q.set("due", p.due);
  return `/manage?${q.toString()}`;
}

/** Today + n days, as an IST calendar date. */
export function istDatePlus(days: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
