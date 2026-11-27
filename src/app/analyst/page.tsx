import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalystChat } from "@/components/analyst/chat";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "AI Analyst · CampusFest Growth Center" };

export default function AnalystPage() {
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-2xl font-semibold">AI Growth Analyst</h1>
        <p className="text-sm text-muted-foreground">
          Answers come only from this product&apos;s data, through the same metric functions as the dashboard. Each answer shows
          the data it used. Proposed tasks are created only when you confirm them. It says when the data can&apos;t answer.
        </p>
      </div>
      <Card className="h-[calc(100vh-14rem)] min-h-[28rem] overflow-hidden p-0">
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading…</p>}>
          <AnalystChat />
        </Suspense>
      </Card>
    </div>
  );
}
