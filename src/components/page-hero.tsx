// Page header used on every screen: an uppercase monospace title on a soft aqua→lavender
// wash, with thin concentric arcs as decoration. Purely presentational.

export function PageHero({
  eyebrow,
  title,
  children,
  aside,
}: {
  eyebrow: string;
  title: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="hero-wash relative isolate overflow-hidden rounded-3xl px-6 py-8 ring-1 ring-foreground/5 sm:px-10 sm:py-10">
      <Arcs />
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl">
          <p className="eyebrow text-foreground/60">{eyebrow}</p>
          <h1 className="display mt-2 text-3xl leading-[1.05] sm:text-5xl">{title}</h1>
          {children && <div className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/70">{children}</div>}
        </div>
        {aside && <div className="relative z-10">{aside}</div>}
      </div>
    </section>
  );
}

function Arcs() {
  // Thin concentric circles, off to the right; hidden from screen readers.
  return (
    <svg
      aria-hidden
      className="hero-arcs pointer-events-none absolute -top-40 -right-24 z-0 h-[520px] w-[520px] text-foreground/15"
      viewBox="0 0 520 520"
      fill="none"
    >
      {[250, 200, 150, 100].map((r) => (
        <circle key={r} cx="260" cy="260" r={r} stroke="currentColor" strokeWidth="1" />
      ))}
      <circle cx="260" cy="260" r="225" stroke="currentColor" strokeWidth="2" strokeDasharray="2 14" />
      <circle cx="260" cy="10" r="5" fill="oklch(0.47 0.17 288)" />
    </svg>
  );
}
