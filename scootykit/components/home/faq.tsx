import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/home/faq-accordion";
import { formatPhone, normalizePakistaniPhone } from "@/lib/commerce/phone";
import { formatPKR } from "@/lib/commerce/format";
import { whatsappHref } from "@/components/layout/social-icons";
import type { StoreSettings } from "@/types";
import "./faq.css";

// Answers use only what the store can stand behind: the existing /faq page, the policy pages and admin Settings.
// Nothing here states a delivery time, return window or warranty. The Shipping and Returns policies are still
// drafts with [X] placeholders, so those answers point to them instead of repeating numbers.
function buildFaqs(s: StoreSettings): FaqItem[] {
  const whatsapp = whatsappHref(s.whatsapp_number);
  const whatsappText = s.whatsapp_number && formatPhone(normalizePakistaniPhone(s.whatsapp_number) ?? s.whatsapp_number);
  const reach: { label: string; node: React.ReactNode }[] = [
    s.contact_phone && { label: "call", node: <a href={`tel:${s.contact_phone}`}>{formatPhone(s.contact_phone)}</a> },
    whatsapp && { label: "WhatsApp", node: <a href={whatsapp} target="_blank" rel="noopener noreferrer">{whatsappText}</a> },
    s.contact_email && { label: "email", node: <a href={`mailto:${s.contact_email}`}>{s.contact_email}</a> },
  ].filter(Boolean) as { label: string; node: React.ReactNode }[];

  const payment =
    s.cod_enabled && s.bank_transfer_enabled ? (
      <>Yes. You can pay with Cash on Delivery when your parcel arrives, or by bank transfer. For bank transfer, the order confirmation page shows our account details after you place the order.</>
    ) : s.cod_enabled ? (
      <>Yes. You can pay with Cash on Delivery when your parcel arrives. Online card and wallet payments are not available yet.</>
    ) : s.bank_transfer_enabled ? (
      <>Cash on Delivery is not available right now. You can pay by bank transfer: the order confirmation page shows our account details after you place the order.</>
    ) : (
      <>Cash on Delivery is not available right now. The payment methods you can use are shown at checkout.</>
    );

  return [
    {
      id: "compatibility",
      q: "Are your accessories compatible with electric scooties?",
      a: (
        <>
          ScootyKit is built around electric scooty and scooter riders. Fitment still depends on the product and your model, so check the description and specifications on each product page. If you are not sure that something will fit,{" "}
          <Link href="/contact">contact us</Link> with your scooty&apos;s make and model before you order.
        </>
      ),
    },
    {
      id: "delivery-area",
      q: "Do you deliver across Pakistan?",
      a: (
        <>
          We deliver to addresses within Pakistan. Delivery charges depend on your city and province and are shown at checkout before you place your order.
          {s.free_delivery_threshold !== null && <> Orders of {formatPKR(s.free_delivery_threshold)} or more get free delivery.</>} See our <Link href="/shipping-policy">shipping policy</Link> for details.
        </>
      ),
    },
    { id: "cod", q: "Is Cash on Delivery available?", a: payment },
    {
      id: "tracking",
      q: "How can I track my order?",
      a: (
        <>
          Open the <Link href="/track-order">Track Order</Link> page and enter your order number and the mobile number you used at checkout. Your order status is shown there.
        </>
      ),
    },
    {
      id: "delivery-time",
      q: "How long does delivery take?",
      a: (
        <>
          {s.delivery_estimate_text ? <>{s.delivery_estimate_text} </> : <>Delivery time depends on your city and area. </>}
          Orders are processed once they are confirmed (we may call or message you on the number you give at checkout), and bank transfer orders once the payment is verified. You can follow your order any time on the{" "}
          <Link href="/track-order">Track Order</Link> page.
        </>
      ),
    },
    {
      id: "returns",
      q: "What is your return and exchange policy?",
      a: (
        <>
          Eligibility and the steps to request a return or exchange are explained in our <Link href="/returns">Return &amp; Exchange Policy</Link>. If an item arrives damaged, defective or incorrect, <Link href="/contact">contact us</Link> with your order number as soon as you can.
        </>
      ),
    },
    {
      id: "helmet-size",
      q: "How do I choose the right helmet size?",
      a: (
        <>
          Measure around your head with a soft tape, just above your eyebrows and ears, at the widest point, then compare it with the size information on the product page. A helmet should feel snug all round without pressing hard on any one spot. If a product page does not list sizes, or you are between two sizes,{" "}
          <Link href="/contact">contact us</Link> before ordering.
        </>
      ),
    },
    {
      id: "support",
      q: "How can I contact customer support?",
      a: (
        <>
          Send us a message from the <Link href="/contact">Contact page</Link>, and include your order number if your question is about an order.
          {reach.length > 0 && (
            <>
              {" "}
              You can also {reach.map((r, i) => (
                <span key={r.label}>
                  {i > 0 && (i === reach.length - 1 ? " or " : ", ")}
                  {r.label} {r.node}
                </span>
              ))}
              .
            </>
          )}
          {s.business_hours && <> Support hours: {s.business_hours}.</>}
        </>
      ),
    },
  ];
}

export function HomeFaq({ settings }: { settings: StoreSettings }) {
  return (
    <section className="container-page pb-14 pt-6 sm:pb-16 sm:pt-10" aria-labelledby="home-faq-title">
      <div className="sk-si mx-auto mb-9 max-w-2xl text-center sm:mb-12">
        <p className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-purple-900">
          <span className="sk-eyebrow-dot h-2 w-2 rounded-full bg-lime-500 ring-2 ring-lime-400/50" aria-hidden="true" />
          Need help?
        </p>
        <h2 id="home-faq-title" className="text-[1.75rem] font-extrabold leading-tight text-ink sm:text-4xl lg:text-[2.5rem]">
          Frequently Asked Questions
        </h2>
        <p className="mt-3 text-base text-muted sm:text-lg">Everything you need to know before your next ride.</p>
      </div>

      <FaqAccordion items={buildFaqs(settings)} />

      <p className="sk-si sk-faq-more mt-9 flex-wrap text-center sm:mt-11">
        Still have questions?{" "}
        <Link href="/contact">
          Contact Us <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}
