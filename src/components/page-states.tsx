import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function NotConfigured() {
  return (
    <Card className="max-w-2xl border-amber-500">
      <CardHeader>
        <CardTitle>Database not connected yet</CardTitle>
        <CardDescription>
          <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> are missing from{" "}
          <code>.env.local</code>. Follow SETUP.md, then restart <code>npm run dev</code>.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function PageError({ error }: { error: unknown }) {
  return (
    <Card className="max-w-2xl border-destructive" role="alert">
      <CardHeader>
        <CardTitle>Could not load the data</CardTitle>
        <CardDescription>
          {error instanceof Error ? error.message : String(error)}. If the Supabase project was paused, restore it from the
          dashboard and reload.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
