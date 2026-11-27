import type { Part } from "@google/genai";

// A tiny scripted "model" used when GEMINI_MOCK=1 (end-to-end tests in CI, no API key).
// It still goes through the real tools and database; only the language model is replaced.

type Used = { name: string; args: unknown; result: unknown }[];

export function mockModelTurn(message: string, allUsed: Used): Part[] {
  // Facts the server pre-loaded aren't the model's own tool calls.
  const used = allUsed.filter((u) => !u.name.endsWith("(pre-loaded)"));
  const m = message.toLowerCase();
  if (!used.length) {
    if (/\b(task|assign)\b/.test(m)) {
      return [
        {
          functionCall: {
            name: "propose_task",
            args: {
              title: "Review Paid Social show-up",
              campaign: "C02",
              owner: "Arjun",
              due_date: "2026-12-31",
              priority: "high",
              rationale: "Paid Social show-up is 50% vs a 78% median.",
              evidence: "340 visitors / 680 registered (mock)",
            },
          },
        },
      ];
    }
    return [{ functionCall: { name: "get_overview", args: {} } }];
  }
  const last = used.at(-1)!;
  const r = last.result as Record<string, unknown>;
  if (last.name === "propose_task") {
    return [{ text: "I've prepared that task. Please review the card and click Confirm to create it (mock answer)." }];
  }
  const v = r.verified_unique_external_visitors as { actual?: number } | undefined;
  return [{ text: `Verified unique external visitors: ${v?.actual ?? "—"} at the end of ${r.snapshot_date} (mock answer).` }];
}
