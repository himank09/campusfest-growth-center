// Shared-password gate (optional, controlled by APP_PASSWORD).
// The cookie holds a SHA-256 of the password (never the password itself). Changing
// APP_PASSWORD invalidates every existing cookie.

export const AUTH_COOKIE = "cf_auth";

export async function tokenFor(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`campusfest-growth-center:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison (avoids leaking how many characters matched). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
