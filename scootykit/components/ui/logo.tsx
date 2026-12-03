import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("h-9 w-9 shrink-0", className)}>
      <rect width="48" height="48" rx="12" fill={inverted ? "#D0FF00" : "#55428B"} />
      <circle cx="25.5" cy="14" r="4.2" fill={inverted ? "#55428B" : "#D0FF00"} />
      <path
        d="M16 28.5c4.5-3.2 10.8-4.1 16.5-2.1l-3-7.4h4.5"
        fill="none"
        stroke={inverted ? "#55428B" : "#D0FF00"}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 33c5.5-2.6 13.8-2.9 22 0"
        fill="none"
        stroke={inverted ? "#24242A" : "#FAF7F0"}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="36" r="2.8" fill={inverted ? "#55428B" : "#D0FF00"} />
      <circle cx="33" cy="36" r="2.8" fill={inverted ? "#55428B" : "#D0FF00"} />
    </svg>
  );
}

export function Logo({ inverted = false, className, href = "/" }: { inverted?: boolean; className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-lg", className)} aria-label="ScootyKit home">
      <LogoMark inverted={inverted} />
      <span
        className={cn(
          "font-display text-[1.3rem] font-extrabold leading-none tracking-[-0.03em]",
          inverted ? "text-surface" : "text-purple-900",
        )}
      >
        Scooty
        <span
          className={cn(
            "ml-0.5 inline-block rounded-md px-1.5 py-0.5 text-[1.15rem] font-extrabold tracking-[-0.03em] transition-colors",
            inverted ? "text-lime-400" : "bg-lime-400 text-ink group-hover:bg-lime-500",
          )}
        >
          Kit
        </span>
      </span>
    </Link>
  );
}
