import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { AUTH_COOKIE, safeEqual, tokenFor } from "@/lib/auth-token";

const req = (path: string, cookie?: string) =>
  new NextRequest(new URL(path, "http://localhost:3000"), { headers: cookie ? { cookie } : {} });

describe("optional password gate", () => {
  afterEach(() => {
    delete process.env.APP_PASSWORD;
  });

  it("is open when APP_PASSWORD is empty", async () => {
    const res = await proxy(req("/manage"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects pages to /login and blocks APIs without the cookie", async () => {
    process.env.APP_PASSWORD = "demo-pass";
    const page = await proxy(req("/decide?date=2025-03-01"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toContain("/login?next=%2Fdecide%3Fdate%3D2025-03-01");
    const api = await proxy(req("/api/chat"));
    expect(api.status).toBe(401);
    const login = await proxy(req("/login"));
    expect(login.headers.get("x-middleware-next")).toBe("1");
  });

  it("lets requests with the right cookie through, and rejects a wrong one", async () => {
    process.env.APP_PASSWORD = "demo-pass";
    const ok = await proxy(req("/", `${AUTH_COOKIE}=${await tokenFor("demo-pass")}`));
    expect(ok.headers.get("x-middleware-next")).toBe("1");
    const bad = await proxy(req("/", `${AUTH_COOKIE}=${await tokenFor("wrong")}`));
    expect(bad.status).toBe(307);
  });

  it("token is a hash (not the password) and comparison is exact", async () => {
    const t = await tokenFor("demo-pass");
    expect(t).toMatch(/^[0-9a-f]{64}$/);
    expect(t).not.toContain("demo-pass");
    expect(safeEqual(t, t)).toBe(true);
    expect(safeEqual(t, t.slice(0, -1) + "0")).toBe(t.endsWith("0"));
  });
});
