import Link from "next/link";
import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

/** Left border and icon colours: the ScootyKit palette, with amber/red only for cards that need attention. */
export const KPI_TONES = {
  purple: { border: "border-l-purple-900", icon: "bg-purple-100 text-purple-900" },
  violet: { border: "border-l-purple-500", icon: "bg-purple-50 text-purple-500" },
  lavender: { border: "border-l-purple-200", icon: "bg-purple-50 text-purple-800" },
  lime: { border: "border-l-lime-500", icon: "bg-lime-100 text-ink" },
  ink: { border: "border-l-ink", icon: "bg-beige text-ink" },
  amber: { border: "border-l-amber-500", icon: "bg-amber-50 text-amber-700" },
  red: { border: "border-l-red-500", icon: "bg-red-50 text-red-700" },
} as const;
export type KpiTone = keyof typeof KPI_TONES;

/** Icon and label on top, the number below at full card width (so six fit in a row on a desktop). */
export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  href,
  testId,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: ComponentType<{ className?: string }>;
  tone: KpiTone;
  href: string;
  testId: string;
}) {
  const t = KPI_TONES[tone];
  return (
    <Link
      href={href}
      data-kpi={testId}
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-l-4 border-line bg-card p-4 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-900",
        t.border,
      )}
    >
      <span className="flex items-start gap-2.5">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", t.icon)} aria-hidden="true">
          <Icon className="h-4.5 w-4.5" />
        </span>
        <span className="min-w-0 pt-0.5 text-[13px] font-semibold leading-snug text-muted">{label}</span>
      </span>
      <span data-kpi-value className="mt-3 block break-words font-display text-lg font-extrabold leading-tight tracking-tight text-ink tabular-nums sm:text-xl 2xl:text-2xl">
        {value}
      </span>
      {hint && <span className="mt-1 block text-xs leading-snug text-muted">{hint}</span>}
    </Link>
  );
}
