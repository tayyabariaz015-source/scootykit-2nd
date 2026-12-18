import Script from "next/script";
import { ALLOW_INDEXING } from "@/lib/env";

/**
 * Google Analytics 4, prepared but off. It loads only when NEXT_PUBLIC_GA_ID is set (a real "G-…" id from
 * the owner's GA property) and the site is publicly launched (SK_ALLOW_INDEXING=1). No id is invented here.
 */
export function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_ID;
  if (!ALLOW_INDEXING || !id || !/^G-[A-Z0-9]{4,12}$/.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true});`}
      </Script>
    </>
  );
}
