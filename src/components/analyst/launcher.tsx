"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BotIcon, Maximize2Icon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnalystChat } from "./chat";

/** "Ask the analyst" button + side panel, available on every page (except /analyst itself). */
export function AnalystLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (pathname.startsWith("/analyst")) return null;
  return (
    <>
      {!open && (
        <Button
          onClick={() => setOpen(true)}
          className="fixed right-5 bottom-5 z-40 h-11 bg-foreground px-5 font-mono text-[0.75rem] tracking-[0.12em] text-background uppercase shadow-xl hover:bg-foreground/90"
          aria-haspopup="dialog"
        >
          <BotIcon className="size-4" /> Ask the analyst
        </Button>
      )}
      {open && (
        <aside
          role="dialog"
          aria-label="AI Growth Analyst"
          className="panel-in fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l bg-background shadow-2xl"
        >
          <div className="flex items-center justify-between bg-foreground px-4 py-3 text-background [&_a:hover]:bg-background/10 [&_button:hover]:bg-background/10">
            <span className="flex items-center gap-2 font-mono text-[0.75rem] tracking-[0.14em] uppercase">
              <BotIcon className="size-4" aria-hidden /> AI Growth Analyst
            </span>
            <div className="flex gap-1">
              <Link href="/analyst" className="rounded-full p-1.5" aria-label="Open full page" onClick={() => setOpen(false)}>
                <Maximize2Icon className="size-4" />
              </Link>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5" aria-label="Close analyst panel">
                <XIcon className="size-4" />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <AnalystChat compact />
          </div>
        </aside>
      )}
    </>
  );
}
