"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import * as w from "@/lib/writes";
import type { WriteResult } from "@/lib/writes";

// Server actions: the only way the browser can change data.
// Each one records WHO made the change (the actor picked in the header) and then
// revalidates every page, so the dashboard, campaign table, decisions and chatbot
// all read the new numbers on their next render.

async function actor(): Promise<string> {
  const v = (await cookies()).get("actor")?.value;
  return v ? decodeURIComponent(v).slice(0, 80) : "anonymous";
}

async function run<T>(fn: (a: string) => Promise<WriteResult<T>>): Promise<WriteResult<T>> {
  try {
    const res = await fn(await actor());
    if (res.ok) revalidatePath("/", "layout");
    return res;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unexpected error" };
  }
}

type Concurrency = { expectedUpdatedAt?: string | null; force?: boolean };

export async function createTaskAction(input: unknown) {
  return run((a) => w.createTask(input, { actor: a }));
}
export async function updateTaskAction(id: string, patch: unknown, c: Concurrency = {}) {
  return run((a) => w.updateTask(id, patch, { actor: a, ...c }));
}
export async function deleteTaskAction(id: string) {
  return run((a) => w.deleteTask(id, { actor: a }));
}

export async function createCampaignAction(input: unknown) {
  return run((a) => w.createCampaign(input, { actor: a }));
}
export async function updateCampaignAction(id: string, patch: unknown, c: Concurrency = {}) {
  return run((a) => w.updateCampaign(id, patch, { actor: a, ...c }));
}
export async function setCampaignArchivedAction(id: string, archived: boolean) {
  return run((a) => w.setCampaignArchived(id, archived, { actor: a }));
}
export async function deleteCampaignAction(id: string) {
  return run((a) => w.deleteCampaign(id, { actor: a }));
}

export async function createDailyAction(input: unknown) {
  return run((a) => w.createDaily(input, { actor: a }));
}
export async function updateDailyAction(id: string, patch: unknown, c: Concurrency = {}) {
  return run((a) => w.updateDaily(id, patch, { actor: a, ...c }));
}
export async function deleteDailyAction(id: string) {
  return run((a) => w.deleteDaily(id, { actor: a }));
}

export async function createTargetAction(input: unknown) {
  return run((a) => w.createTarget(input, { actor: a }));
}
export async function deleteTargetAction(id: string) {
  return run((a) => w.deleteTarget(id, { actor: a }));
}
export async function updateAssumptionAction(input: unknown) {
  return run((a) => w.updateAssumption(input, { actor: a }));
}
export async function restoreDefaultAssumptionsAction() {
  return run((a) => w.restoreDefaultAssumptions({ actor: a }));
}

export async function addStatusVersionAction(input: unknown) {
  return run((a) => w.addStatusVersion(input, { actor: a }));
}
export async function deleteStatusVersionAction(historyId: string) {
  return run((a) => w.deleteStatusVersion(historyId, { actor: a }));
}

export async function resetToOriginalAction(keepTasks: boolean, confirmation: string) {
  // Double confirmation: the dialog requires typing RESET.
  if (confirmation !== "RESET") return { ok: false, error: 'Type RESET to confirm.' } as WriteResult;
  return run((a) => w.resetToOriginal(keepTasks, { actor: a }));
}

export async function updateDecisionRuleAction(input: unknown) {
  return run((a) => w.updateDecisionRule(input, { actor: a }));
}
