"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR, formatIndianNumber } from "@/lib/format";

/**
 * A number that counts up to its value when it first appears.
 * The server-rendered HTML always holds the final value (readable without JavaScript);
 * the animation only runs in the browser, and never for reduced-motion users.
 */
export function CountUp({ value, money = false, duration = 900 }: { value: number; money?: boolean; duration?: number }) {
  const fmt = (n: number) => (money ? formatINR(n) : formatIndianNumber(n));
  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef<number | null>(null);

  useEffect(() => {
    const from = prev.current ?? 0;
    prev.current = value;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === value) {
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (value - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {fmt(shown)}
    </span>
  );
}
