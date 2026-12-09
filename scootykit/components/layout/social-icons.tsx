import type { SVGProps } from "react";
import { normalizePakistaniPhone } from "@/lib/commerce/phone";

/** wa.me needs the international form: 0300... becomes 92300... Returns null when no usable number is set. */
export function whatsappHref(number: string | null): string | null {
  if (!number) return null;
  const local = normalizePakistaniPhone(number);
  const digits = local ? `92${local.slice(1)}` : number.replace(/\D/g, "");
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export function FacebookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.3c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.1v2.5H7.6V14h2.7v8z" />
    </Icon>
  );
}

export function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17" cy="7" r="1.3" />
    </Icon>
  );
}

export function TikTokIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M16.4 2.5c.3 2.3 1.7 3.9 4 4.1v3c-1.4.1-2.7-.3-4-1.1v6c0 3.6-2.6 6.5-6.200 6.5-3.200 0-5.900-2.500-5.900-5.800 0-3.600 3.100-6.200 6.700-5.700v3.100c-1.700-.5-3.600.6-3.6 2.600 0 1.5 1.200 2.7 2.700 2.7 1.700 0 3-1.200 3-3.200V2.500z" />
    </Icon>
  );
}

export function WhatsAppIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 2.8a9.2 9.2 0 0 0-7.9 13.9L2.8 21.2l4.7-1.2A9.2 9.2 0 1 0 12 2.8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9.1 7.4c.2 0 .4 0 .6.4l.8 1.9c.1.2 0 .4-.1.5l-.5.7c-.1.1-.2.3 0 .5a7.3 7.3 0 0 0 3.2 2.800c.2.1.4.1.5-.1l.7-.9c.2-.2.300-.2.5-.1l1.9.9c.2.1.4.2.4.300 0 .1 0 .8-.300 1.300-.4.600-1.3 1.100-2 1.100-1.700 0-3.8-.9-5.400-2.600-1.300-1.4-2.200-3-2.200-4.400 0-1.200.6-1.900 1-2.200.200-.2.600-.100.900-.100z" />
    </Icon>
  );
}
