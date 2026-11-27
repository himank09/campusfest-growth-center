import { AUTH_COOKIE, safeEqual, tokenFor } from "@/lib/auth-token";

// POST /api/login (form: password, next) → sets the auth cookie and redirects back.
// Brute-force friction: a short fixed delay on every attempt.
export async function POST(req: Request) {
  const form = await req.formData();
  const given = String(form.get("password") ?? "").slice(0, 200);
  const nextRaw = String(form.get("next") ?? "/");
  // Only allow relative paths back into this app (no open redirect).
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";
  const password = process.env.APP_PASSWORD ?? "";
  await new Promise((r) => setTimeout(r, 400));

  const base = new URL(req.url);
  if (!password || safeEqual(await tokenFor(given), await tokenFor(password))) {
    const res = Response.redirect(new URL(next, base), 303);
    const headers = new Headers(res.headers);
    if (password) {
      headers.append(
        "set-cookie",
        `${AUTH_COOKIE}=${await tokenFor(password)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${base.protocol === "https:" ? "; Secure" : ""}`,
      );
    }
    return new Response(null, { status: 303, headers });
  }
  return Response.redirect(new URL(`/login?error=1&next=${encodeURIComponent(next)}`, base), 303);
}
