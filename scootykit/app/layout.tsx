import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AccountSync } from "@/components/layout/account-sync";
import { Toaster } from "@/components/ui/toaster";
import { Analytics } from "@/components/layout/analytics";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/env";
import "./globals.css";

const inter = localFont({
  src: "./fonts/Inter-Variable.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const jakarta = localFont({
  src: "./fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "ScootyKit — Electric Scooty & Scooter Accessories in Pakistan",
    template: "%s | ScootyKit",
  },
  description:
    "Shop premium electric scooty and scooter accessories in Pakistan — helmets, gloves, covers, anti-theft locks, mobile holders, LED lights and more. Cash on Delivery available.",
  applicationName: "ScootyKit",
  keywords: ["scooty accessories", "electric scooty", "scooter accessories Pakistan", "helmets", "riding gloves", "mobile holder", "ScootyKit"],
  openGraph: {
    type: "website",
    siteName: "ScootyKit",
    locale: "en_PK",
    url: SITE_URL,
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
  // Previews and drafts stay out of search results until the public launch sets SK_ALLOW_INDEXING=1.
  ...(ALLOW_INDEXING ? {} : { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } }),
  // Google Search Console: set the token Google gives you; nothing is added without it.
  ...(process.env.SK_GSC_VERIFICATION ? { verification: { google: process.env.SK_GSC_VERIFICATION } } : {}),
};

export const viewport: Viewport = {
  themeColor: "#55428B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-PK" className={`${inter.variable} ${jakarta.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-xl focus:bg-purple-900 focus:px-4 focus:py-2 focus:font-semibold focus:text-lime-400"
        >
          Skip to content
        </a>
        {children}
        <AccountSync />
        <Toaster />
        <Analytics />
      </body>
    </html>
  );
}
