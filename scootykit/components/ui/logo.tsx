import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The rider from the official logo, on the logo's purple. */
export function LogoMark({ className }: { className?: string }) {
  return <Image src="/brand/scootykit-icon.png" alt="" width={48} height={48} loading="eager" className={cn("h-9 w-9 shrink-0", className)} />;
}

/**
 * The official ScootyKit logo. Its purple lettering needs a light background,
 * so on dark surfaces it sits on a light panel instead of being recoloured.
 */
export function Logo({ inverted = false, className, href = "/" }: { inverted?: boolean; className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center rounded-lg", inverted && "rounded-2xl bg-surface px-4 py-3", className)} aria-label="ScootyKit home">
      <Image src="/brand/scootykit-logo.png" alt="ScootyKit" width={840} height={265} sizes="180px" loading="eager" className="h-9 w-auto sm:h-11" />
    </Link>
  );
}
