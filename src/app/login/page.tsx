import { Suspense } from "react";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { first, type PageSearchParams } from "@/lib/snapshot";

export const metadata: Metadata = { title: "Sign in · CampusFest Growth Center" };

export default function LoginPage({ searchParams }: { searchParams: PageSearchParams }) {
  return (
    <Suspense fallback={null}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageSearchParams }) {
  const sp = await searchParams;
  const next = first(sp.next) ?? "/";
  const error = first(sp.error) === "1";
  return (
    <Card className="mx-auto mt-12 max-w-sm">
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>This demo is protected by a shared password.</CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" action="/api/login" className="space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="block text-sm">
            Password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              autoFocus
              maxLength={200}
              aria-invalid={error}
              aria-describedby={error ? "login-error" : undefined}
              className="mt-1 h-9 w-full rounded-md border bg-background px-2"
            />
          </label>
          {error && (
            <p id="login-error" role="alert" className="text-sm text-destructive">
              That password isn&apos;t right.
            </p>
          )}
          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
