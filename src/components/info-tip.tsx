"use client";

import { InfoIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** A small (i) button that shows a definition on hover or keyboard focus. */
export function InfoTip({ text, label = "Definition" }: { text: string; label?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={`${label}: ${text}`}
        className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <InfoIcon className="size-3.5" aria-hidden />
      </TooltipTrigger>
      <TooltipContent className="max-w-sm text-left leading-snug">{text}</TooltipContent>
    </Tooltip>
  );
}

/** A value whose numerator and denominator are shown on hover (conversion rates). */
export function RatioTip({ children, detail }: { children: React.ReactNode; detail: string }) {
  return (
    <Tooltip>
      <TooltipTrigger className="cursor-help underline decoration-dotted underline-offset-2" aria-label={detail}>
        {children}
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  );
}
