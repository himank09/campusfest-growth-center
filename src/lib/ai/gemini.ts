import "server-only";
import { GoogleGenAI } from "@google/genai";
import { getServerEnv } from "@/lib/env";

// Gemini client with friendly failure handling:
// - one retry with backoff on rate limits (429) and server errors (5xx),
// - then the next model from GEMINI_FALLBACK_MODELS (when a model is overloaded or its
//   free-tier daily quota is used up; each model has its own daily quota).

let ai: GoogleGenAI | null = null;

export function geminiConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL);
}

export function getAi(): GoogleGenAI {
  if (!ai) ai = new GoogleGenAI({ apiKey: getServerEnv().GEMINI_API_KEY });
  return ai;
}

export function modelsToTry(): string[] {
  const env = getServerEnv();
  const extra = env.GEMINI_FALLBACK_MODELS.split(",").map((s) => s.trim()).filter(Boolean);
  return [...new Set([env.GEMINI_MODEL, ...extra])];
}

export function statusOf(e: unknown): number | null {
  const s = (e as { status?: number })?.status;
  if (typeof s === "number") return s;
  const m = /"code":\s*(\d{3})/.exec(String((e as Error)?.message ?? ""));
  return m ? Number(m[1]) : null;
}

/** A daily free-tier quota is used up: retrying the same model today is pointless. */
export function isDailyQuota(e: unknown): boolean {
  return statusOf(e) === 429 && /PerDay/i.test(String((e as Error)?.message ?? ""));
}

export function isRetryable(e: unknown): boolean {
  const s = statusOf(e);
  return s === 429 || (s !== null && s >= 500);
}

// Models that failed recently are skipped for a while, so later questions (and later tool
// rounds of the same question) go straight to a model that works:
//   daily free-tier quota used up → skip until midnight Pacific (≈ 12:30–13:30 IST) / 6 h,
//   overloaded (503) or rate-limited (429/min) → skip for 2 minutes.
const cooldownUntil = new Map<string, number>();
const CALL_TIMEOUT_MS = 12_000;

/** Runs `fn(model, signal)` with model fallback, one retry per model, and a per-call timeout. */
export async function withGemini<T>(fn: (model: string, signal: AbortSignal) => Promise<T>): Promise<T> {
  let last: unknown;
  const all = modelsToTry();
  const ready = all.filter((m) => (cooldownUntil.get(m) ?? 0) < Date.now());
  const cooling = all.filter((m) => !ready.includes(m) && (cooldownUntil.get(m) ?? 0) - Date.now() < 3 * 3600_000);
  // Ready models first; if they all fail, give short-cooldown models one more chance
  // (a model that was busy two minutes ago is often fine now).
  for (const model of [...ready, ...cooling]) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), CALL_TIMEOUT_MS);
      const t0 = Date.now();
      try {
        const out = await fn(model, ac.signal);
        console.info(`[gemini] ${model} ok in ${Date.now() - t0} ms`);
        return out;
      } catch (e) {
        last = e;
        const aborted = ac.signal.aborted;
        console.warn(`[gemini] ${model} failed in ${Date.now() - t0} ms: ${aborted ? "timeout" : (statusOf(e) ?? (e as Error)?.message)}`);
        if (!aborted && !isRetryable(e)) throw e;
        if (isDailyQuota(e)) {
          cooldownUntil.set(model, Date.now() + 6 * 3600_000);
          break; // next model
        }
        if (aborted || statusOf(e) === 503 || statusOf(e) === 429) {
          cooldownUntil.set(model, Date.now() + 120_000);
          break; // don't wait on an overloaded model; try the next one
        }
        if (attempt === 0) await new Promise((r) => setTimeout(r, 1000 + Math.random() * 500)); // backoff
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw last;
}

export function friendlyError(e: unknown): { message: string; retryable: boolean } {
  const s = statusOf(e);
  if (isDailyQuota(e)) return { message: "Today's free Gemini quota is used up for every configured model (a free-tier limit, not an app error). Dashboards and management keep working; the analyst is back when the quota resets, or immediately with a paid API key.", retryable: false };
  if (s === 429) return { message: "The free AI tier is rate-limited right now (a provider limit, not an app error). Please wait a minute and retry.", retryable: true };
  if (s !== null && s >= 500) return { message: "The AI model is overloaded right now. Please retry in a moment.", retryable: true };
  if ((e as Error)?.name === "AbortError" || /abort/i.test(String((e as Error)?.message))) return { message: "The AI models are slow to respond right now. Please retry in a moment.", retryable: true };
  if (s === 400) return { message: "The AI service rejected the request. Try rephrasing.", retryable: true };
  if (s === 401 || s === 403) return { message: "The Gemini API key is missing or invalid (check GEMINI_API_KEY).", retryable: false };
  return { message: "Something went wrong talking to the AI service. Please retry.", retryable: true };
}
