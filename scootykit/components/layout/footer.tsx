import Link from "next/link";
import { Banknote, Building2, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { formatPhone } from "@/lib/commerce/phone";
import type { Category, StoreSettings } from "@/types";

const HELP_LINKS = [
  { href: "/track-order", label: "Track Your Order" },
  { href: "/faq", label: "FAQ" },
  { href: "/shipping-policy", label: "Shipping Policy" },
  { href: "/returns", label: "Returns & Exchanges" },
  { href: "/contact", label: "Contact Us" },
];

const COMPANY_LINKS = [
  { href: "/about", label: "About ScootyKit" },
  { href: "/shop", label: "Shop All" },
  { href: "/categories", label: "All Categories" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

export function Footer({ settings, categories }: { settings: StoreSettings; categories: Category[] }) {
  const socials = [
    { href: settings.social_facebook, label: "Facebook" },
    { href: settings.social_instagram, label: "Instagram" },
    { href: settings.social_tiktok, label: "TikTok" },
  ].filter((s): s is { href: string; label: string } => Boolean(s.href));

  return (
    <footer className="mt-auto bg-purple-900 text-purple-100">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr_1fr]">
        <div>
          <Logo inverted />
          <p className="mt-4 max-w-xs text-sm leading-6 text-purple-200/90">
            {settings.tagline} Dedicated electric scooty and scooter accessories curated for riders across Pakistan.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm">
            {settings.contact_phone && (
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-lime-400" />
                <a href={`tel:${settings.contact_phone}`} className="hover:text-white">
                  {formatPhone(settings.contact_phone)}
                </a>
              </li>
            )}
            {settings.contact_email && (
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-lime-400" />
                <a href={`mailto:${settings.contact_email}`} className="hover:text-white">
                  {settings.contact_email}
                </a>
              </li>
            )}
            {settings.business_address && (
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" />
                <span>{settings.business_address}</span>
              </li>
            )}
          </ul>
          {socials.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/20 bg-purple-800/60 px-3.5 py-1.5 text-xs font-semibold text-surface transition-colors hover:border-lime-400 hover:text-lime-400"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </div>

        {categories.length > 0 && (
          <FooterColumn title="Shop categories">
            {categories.slice(0, 6).map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}`} className="transition-colors hover:text-lime-400">
                  {c.name}
                </Link>
              </li>
            ))}
          </FooterColumn>
        )}
        <FooterColumn title="Customer care">
          {HELP_LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition-colors hover:text-lime-400">
                {l.label}
              </Link>
            </li>
          ))}
        </FooterColumn>
        <FooterColumn title="ScootyKit">
          {COMPANY_LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="transition-colors hover:text-lime-400">
                {l.label}
              </Link>
            </li>
          ))}
        </FooterColumn>
      </div>
      <div className="border-t border-white/12 bg-purple-950/60">
        <div className="container-page flex flex-col items-center justify-between gap-4 py-6 text-xs text-purple-200/80 sm:flex-row">
          <p>© {new Date().getFullYear()} ScootyKit. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {settings.cod_enabled && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-purple-900/70 px-3 py-1 font-semibold text-surface">
                <Banknote className="h-3.5 w-3.5 text-lime-400" /> Cash on Delivery
              </span>
            )}
            {settings.bank_transfer_enabled && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-purple-900/70 px-3 py-1 font-semibold text-surface">
                <Building2 className="h-3.5 w-3.5 text-lime-400" /> Bank Transfer
              </span>
            )}
            <span className="px-1">Prices in Pakistani Rupees (PKR)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-lime-400">{title}</h2>
      <ul className="space-y-2.5 text-sm text-purple-100/90">{children}</ul>
    </div>
  );
}
