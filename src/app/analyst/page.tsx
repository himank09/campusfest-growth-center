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
        Grounded in this product&apos;s data. Shows its sources, and creates tasks only when you confirm.
      </PageHero>
      <Card className="h-[calc(100vh-17rem)] min-h-[30rem] overflow-hidden p-0">
        <Suspense fallback={<p className="p-4 text-sm text-muted-foreground">Loading…</p>}>
          <AnalystChat />
        </Suspense>
      </Card>
    </div>
  );
}
