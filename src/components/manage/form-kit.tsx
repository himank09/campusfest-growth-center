"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { WriteResult } from "@/lib/writes";

/**
 * Runs a server action and reports the outcome:
 * success (+ any warnings) as toasts, field errors back to the form,
 * and a stale-edit conflict as a warning that offers "Save anyway".
 */
export function useWrite() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [conflict, setConflict] = useState<Record<string, unknown> | null>(null);

  function run<T>(fn: () => Promise<WriteResult<T>>, success: string, onOk?: (r: WriteResult<T>) => void) {
    start(async () => {
      const res = await fn();
      if (res.ok) {
        setErrors({});
        setConflict(null);
        toast.success(success);
        for (const w of res.warnings ?? []) toast.warning(w);
        onOk?.(res);
        router.refresh();
      } else if (res.conflict) {
        setConflict((res.current ?? null) as Record<string, unknown> | null);
        toast.warning(res.error);
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error ?? "Could not save");
      }
    });
  }
  return { run, pending, errors, setErrors, conflict, setConflict };
}

export function Field({
  label,
  name,
  error,
  children,
  hint,
  className,
}: {
  label: string;
  name: string;
  error?: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className="eyebrow mb-1.5 block text-foreground/70">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${name}-error`} role="alert" className="mt-0.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputCls =
  "h-9 w-full rounded-xl border-0 bg-background px-3 text-sm ring-1 ring-foreground/12 transition-shadow aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Two-step delete: the button asks "Delete? Yes / No" in place (keyboard accessible). */
export function ConfirmButton({
  label,
  confirmLabel = "Yes, delete",
  onConfirm,
  disabled,
  variant = "outline",
}: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  variant?: "outline" | "destructive" | "ghost";
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button type="button" size="sm" variant={variant} disabled={disabled} onClick={() => setAsking(true)}>
        {label}
      </Button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label="Confirm">
      <span className="text-xs">Sure?</span>
      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)}>
        No
      </Button>
    </span>
  );
}

/** Shown when the row changed after it was loaded. */
export function ConflictNotice({
  current,
  onForce,
  onReload,
}: {
  current: Record<string, unknown>;
  onForce: () => void;
  onReload: () => void;
}) {
  return (
    <div role="alert" className="rounded-md border border-amber-500 bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
      <p className="font-medium">Someone changed this row after you opened it.</p>
      <p className="mt-1 break-all text-muted-foreground">Current values: {JSON.stringify(current).slice(0, 300)}</p>
      <div className="mt-2 flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onReload}>
          Discard my edit
        </Button>
        <Button type="button" size="sm" variant="destructive" onClick={onForce}>
          Save anyway (overwrite)
        </Button>
      </div>
    </div>
  );
}
