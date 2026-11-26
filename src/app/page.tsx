import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Placeholder for the Measure dashboard (milestone 4).
export default function Home() {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Scaffold is running</CardTitle>
        <CardDescription>Milestone 1 of 9: project setup.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          The dashboard will appear here once the database (milestone 2) and the metrics engine
          (milestone 3) are in place.
        </p>
        <p className="text-muted-foreground">Event: CampusFest 2025 · 12–13 April 2025 · IST · INR</p>
      </CardContent>
    </Card>
  );
}
