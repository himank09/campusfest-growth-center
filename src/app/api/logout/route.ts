import { AUTH_COOKIE } from "@/lib/auth-token";

// POST /api/logout → clears the password cookie.
export async function POST(req: Request) {
  return new Response(null, {
    status: 303,
    headers: { location: new URL("/login", req.url).toString(), "set-cookie": `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` },
  });
}
