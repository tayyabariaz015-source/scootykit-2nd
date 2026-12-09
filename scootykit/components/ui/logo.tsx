import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** The rider from the official logo, on the logo's purple. */
export function LogoMark({ className }: { className?: string }) {
  return <Image src="/brand/scootykit-icon.png" alt="" width={48} height={48} loading="eager" className={cn("h-9 w-9 shrink-0", className)} />;
}

/** The official ScootyKit logo. Its purple lettering needs a light background. `large` is the footer size. */
export function Logo({ large = false, className, href = "/" }: { large?: boolean; className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center rounded-lg", className)} aria-label="ScootyKit home">
      <Image src="/brand/scootykit-logo.png" alt="ScootyKit" width={840} height={265} sizes={large ? "240px" : "(min-width: 640px) 180px, 150px"} loading="eager" className={cn("w-auto", large ? "h-[47px] sm:h-[57px]" : "h-[46px] sm:h-14")} />
    </Link>
  );
}
