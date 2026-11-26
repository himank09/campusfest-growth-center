import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoTip } from "@/components/info-tip";

/** Every chart gets a title, a short description, and a "data as of" note (brief §10). */
export function ChartCard({
  title,
  description,
  asOf,
  definition,
  children,
  footer,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  asOf: string;
  definition?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5">
          {title}
          {definition && <InfoTip text={definition} />}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {children}
        <p className="mt-2 text-xs text-muted-foreground">
          Data as of end of {asOf} (IST).{footer ? " " : ""}
          {footer}
        </p>
      </CardContent>
    </Card>
  );
}

/** Colour for a campaign, by its fixed slot (C01 → series-1, ...). New campaigns cycle to muted. */
export function campaignColor(campaignId: string | null, index?: number): string {
  if (!campaignId) return "var(--series-muted)";
  const m = /^C0?(\d+)$/.exec(campaignId);
  const n = m ? Number(m[1]) : (index ?? 99) + 1;
  return n >= 1 && n <= 8 ? `var(--series-${n})` : "var(--series-muted)";
}
