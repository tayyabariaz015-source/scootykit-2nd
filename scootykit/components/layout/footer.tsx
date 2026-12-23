import Link from "next/link";
import type { CSSProperties } from "react";
import { Banknote, Building2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { FloatingActions } from "@/components/layout/floating-actions";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon, whatsappHref } from "@/components/layout/social-icons";
import { Logo } from "@/components/ui/logo";
import { formatPhone, normalizePakistaniPhone } from "@/lib/commerce/phone";
import type { Category, StoreSettings } from "@/types";
import "./footer.css";

const HELP_LINKS = [
  { href: "/faq", label: "FAQ" },
  { href: "/shipping-policy", label: "Shipping Policy" },
  { href: "/returns", label: "Returns & Exchanges" },
  { href: "/track-order", label: "Track Order" },
  { href: "/contact", label: "Contact Us" },
];

const COMPANY_LINKS = [
  { href: "/about", label: "About ScootyKit" },
  { href: "/shop", label: "Shop" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms & Conditions" },
];

export function Footer({ settings, categories }: { settings: StoreSettings; categories: Category[] }) {
  // Contact details and social links come only from admin Settings. A social icon without a saved URL looks the same but is not a link.
  const whatsapp = whatsappHref(settings.whatsapp_number);
  const socials = [
    { href: settings.social_facebook, label: "Facebook", Icon: FacebookIcon, brand: "#1877f2" },
    { href: settings.social_instagram, label: "Instagram", Icon: InstagramIcon, brand: "#e4405f" },
    { href: settings.social_tiktok, label: "TikTok", Icon: TikTokIcon, brand: "#000000" },
    { href: whatsapp, label: "WhatsApp", Icon: WhatsAppIcon, brand: "#25d366" },
  ];
  const whatsappText = settings.whatsapp_number && formatPhone(normalizePakistaniPhone(settings.whatsapp_number) ?? settings.whatsapp_number);
  const contacts = [
    { label: "Phone", Icon: Phone, value: settings.contact_phone && formatPhone(settings.contact_phone), href: `tel:${settings.contact_phone}` },
    { label: "WhatsApp", Icon: WhatsAppIcon, value: whatsapp && whatsappText, href: whatsapp ?? "" },
    { label: "Email", Icon: Mail, value: settings.contact_email, href: `mailto:${settings.contact_email}` },
  ];

  return (
    <>
      <footer className="mt-auto border-t border-line bg-surface text-ink">
        <div className="container-page grid grid-cols-2 gap-x-6 gap-y-11 py-14 sm:py-16 lg:grid-cols-[1.4fr_1fr_1fr_1.15fr] lg:gap-x-10">
          <div className="col-span-2 md:col-span-1">
            <Logo large />
            <p className="mt-5 max-w-xs text-[15px] leading-7 text-ink/85">
              {settings.tagline} Dedicated electric scooty and scooter accessories curated for riders across Pakistan.
            </p>
            <ul className="mt-6 flex gap-3">
              {socials.map(({ href, label, Icon, brand }) => (
                <li key={label}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="sk-social" style={{ "--brand": brand } as CSSProperties}>
                      <Icon className="h-5 w-5" />
                    </a>
                  ) : (
                    <span title={`${label}: link coming soon`} className="sk-social sk-social-pending" style={{ "--brand": brand } as CSSProperties}>
                      <Icon className="h-5 w-5" />
                      <span className="sr-only">{label}: link coming soon</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {categories.length > 0 && (
            <FooterColumn title="Shop Categories">
              <ul className="space-y-3">
                {categories.slice(0, 6).map((c) => (
                  <li key={c.slug}>
                    <Link href={`/category/${c.slug}`} className="sk-link">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </FooterColumn>
          )}

          <FooterColumn title="Customer Care">
            <ul className="space-y-3">
              {HELP_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="sk-link">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn title="Contact Us" className="col-span-2 md:col-span-1">
            {/* Phones (below 640px): Phone and WhatsApp side by side in two equal columns, Email (and address,
                hours) below on its own line; a number wraps inside its column. From 640px exactly as before. */}
            <ul className="space-y-4 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-4 max-sm:space-y-0">
              {contacts.map(({ label, Icon, value, href }) => (
                <li key={label} className={label === "Email" ? "flex items-center gap-3 max-sm:col-span-2" : "flex items-center gap-3 max-sm:min-w-0"}>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-purple-900/15 bg-white text-purple-900">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold uppercase tracking-wider text-muted">{label}</span>
                    {value ? (
                      <a
                        href={href}
                        className={label === "Email" ? "sk-link break-all font-medium" : "sk-link break-all font-medium max-sm:[word-break:normal] max-sm:[overflow-wrap:anywhere]"}
                        {...(label === "WhatsApp" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      >
                        {value}
                      </a>
                    ) : (
                      <span className="text-muted">Coming soon</span>
                    )}
                  </span>
                </li>
              ))}
              {settings.business_address && (
                <li className="flex items-start gap-3 max-sm:col-span-2">
                  <MapPin className="mx-[11px] mt-1 h-[18px] w-[18px] shrink-0 text-purple-900" aria-hidden="true" />
                  <span>{settings.business_address}</span>
                </li>
              )}
              {settings.business_hours && (
                <li className="flex items-start gap-3 max-sm:col-span-2">
                  <Clock className="mx-[11px] mt-1 h-[18px] w-[18px] shrink-0 text-purple-900" aria-hidden="true" />
                  <span>{settings.business_hours}</span>
                </li>
              )}
            </ul>
            <Link href="/contact" className="sk-link mt-5 inline-block text-sm font-bold text-purple-900">
              Send us a message
            </Link>
          </FooterColumn>
        </div>

        {/* Phones: About is hidden here (the page stays at /about and in the tablet/desktop footer) and the other
            three links sit on one line with slightly smaller text and spacing. */}
        <div className="container-page">
          <ul className="flex flex-wrap justify-center gap-x-7 gap-y-2 border-t border-line py-4 text-sm text-ink/80 max-sm:flex-nowrap max-sm:gap-x-4 max-sm:whitespace-nowrap max-sm:text-[13px]">
            {COMPANY_LINKS.map((l) => (
              <li key={l.href} className={l.href === "/about" ? "max-sm:hidden" : undefined}>
                <Link href={l.href} className="sk-link">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* side padding below lg keeps the text clear of the two floating buttons */}
        <div className="bg-purple-900 text-white">
          <div className="container-page flex flex-col items-center justify-between gap-2 px-[4.5rem] py-3.5 text-center text-xs sm:px-24 lg:flex-row lg:px-24 min-[1440px]:px-8">
            <p>© {new Date().getFullYear()} ScootyKit. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 font-semibold">
              {settings.cod_enabled && (
                <span className="inline-flex items-center gap-1.5">
                  <Banknote className="h-4 w-4 text-lime-400" aria-hidden="true" /> Cash on Delivery
                </span>
              )}
              {settings.bank_transfer_enabled && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-lime-400" aria-hidden="true" /> Bank Transfer
                </span>
              )}
              {/* hidden on phones (owner request); tablet and desktop unchanged */}
              <span className="max-sm:hidden">Prices in Pakistani Rupees (PKR)</span>
            </div>
          </div>
        </div>
      </footer>
      <FloatingActions whatsapp={whatsapp} />
    </>
  );
}

function FooterColumn({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <h2 className="mb-5 text-lg font-extrabold text-purple-900">{title}</h2>
      <div className="text-[15px]">{children}</div>
    </div>
  );
}
