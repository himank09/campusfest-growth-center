import { Suspense } from "react";
import { PageHero } from "@/components/page-hero";
import type { Metadata } from "next";
import { AnalystChat } from "@/components/analyst/chat";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "AI Analyst · CampusFest Growth Center" };

export default function AnalystPage() {
  return (
    <div className="space-y-5">
      <PageHero eyebrow="AI · Growth analyst & copilot" title="Ask the data">
        Answers come only from this product&apos;s data, through the same metric functions as the dashboard. Each answer shows
        the data it used. Proposed tasks are created only when you confirm them. It says when the data can&apos;t answer.
      </PageHero>
      <Card className="h-[calc(100vh-17rem)] min-h-[30rem] overflow-hidden p-0">
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading…</p>}>
          <AnalystChat />
        </Suspense>
      </Card>
    </div>
  );
}
