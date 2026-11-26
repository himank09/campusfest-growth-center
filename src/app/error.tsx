"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Shown when a page fails to load (e.g. the database is paused or unreachable).
// Other pages keep working; "Try again" re-renders this one.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="max-w-2xl border-destructive" role="alert">
      <CardHeader>
        <CardTitle>Something went wrong loading this page</CardTitle>
        <CardDescription>
          {error.message || "Unexpected error"}. If the Supabase project was paused after inactivity, restore it from the
          Supabase dashboard, then try again.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={reset}>Try again</Button>
      </CardContent>
    </Card>
  );
}
