import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Banknote, Building2, Lock, MapPin, PackageSearch, ShoppingBag, Truck } from "lucide-react";
import { CopyButton } from "@/components/checkout/copy-button";
import { OrderTimeline } from "@/components/checkout/order-timeline";
import { WhatsAppIcon, whatsappHref } from "@/components/layout/social-icons";
import { ProductImageFallback } from "@/components/products/product-card";
import { ButtonLink } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { getIsAdmin, getUser } from "@/lib/auth/session";
import { mapOrder } from "@/lib/data/account";
import { getStoreSettings } from "@/lib/data/settings";
import { formatPKR } from "@/lib/commerce/format";
import { formatPhone } from "@/lib/commerce/phone";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from "@/lib/commerce/status";
import { createAdminClient, isServiceRoleConfigured } from "@/lib/supabase/admin";
import { firstParam, formatDate } from "@/lib/utils";
import type { Order, StoreSettings } from "@/types";

// Depends on the signed-in user — never prerender.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Order Confirmation", robots: { index: false, follow: false } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function OrderConfirmationPage({ params, searchParams }: PageProps<"/order-confirmation/[orderNumber]">) {
  const { orderNumber } = await params;
  const token = firstParam((await searchParams).t) ?? "";
  const number = decodeURIComponent(orderNumber).toUpperCase();

  let order: Order | null = null;
  if (isServiceRoleConfigured() && /^SK-\d{6}-[A-Z0-9]{5}$/.test(number)) {
    const { data } = await createAdminClient()
      .from("orders")
      .select("*, items:order_items(*), history:order_status_history(status, payment_status, created_at)")
      .eq("order_number", number)
      .maybeSingle();
    if (data) {
      const user = await getUser();
      // Access: secret token from checkout, the owning account, or an admin.
      const allowed =
        (UUID_RE.test(token) && token.toLowerCase() === String(data.access_token).toLowerCase()) ||
        (user && data.user_id === user.id) ||
        (user && (await getIsAdmin()));
      if (allowed) order = mapOrder(data);
    }
  }

  if (!order) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={Lock}
          title="Order details are private"
          description="For your security, order details are only shown from the confirmation link, to the account that placed the order, or via order tracking with your phone number."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href="/track-order">Track an order</ButtonLink>
              <ButtonLink href="/login" variant="outline">
                Sign in
              </ButtonLink>
            </div>
          }
        />
      </div>
    );
  }

  const settings = await getStoreSettings();
  const closed = order.status === "cancelled" || order.status === "returned";
  const justPlaced = !closed && isRecent(order.created_at, 30);
  const firstName = order.customer_name.trim().split(/\s+/)[0]?.slice(0, 40) ?? "";
  const whatsapp = whatsappHref(settings.whatsapp_number);
  const helpLink = whatsapp ? `${whatsapp}?text=${encodeURIComponent(`Hi ScootyKit, I have a question about my order ${order.order_number}.`)}` : null;

  return (
    <div className="container-page max-w-5xl py-8 sm:py-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-purple-100 via-purple-50 to-card px-5 py-10 text-center shadow-card sm:px-10 sm:py-12">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime-400/25 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full bg-purple-200/60 blur-3xl" />
        <div className="relative">
          {!closed && <SuccessMark />}
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-purple-800">{justPlaced ? "Order placed" : "Your order"}</p>
          <h1 data-testid="thanks-heading" className="mt-2 text-balance text-4xl font-extrabold sm:text-5xl">
            {justPlaced ? (firstName ? `Thank you, ${firstName}!` : "Thank you!") : firstName ? `Your order, ${firstName}` : "Your order"}
          </h1>
          {justPlaced && <p className="mx-auto mt-3 max-w-md text-[15px] text-ink-soft">We&apos;ve received your order. Here is everything you need, in one place.</p>}

          <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-2xl border border-purple-200 bg-card/90 px-4 py-2.5 shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Order number</span>
            <span data-testid="order-number" data-copy-source={order.order_number} className="font-display text-lg font-extrabold tracking-wide text-purple-950">
              {order.order_number}
            </span>
            <CopyButton value={order.order_number} label="Copy order number" />
          </div>
          <p className="mt-3 text-sm text-muted">
            Placed {formatDate(order.created_at, true)}
            {justPlaced && " · Keep this number to track your order."}
          </p>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-6">
          {!closed && <NextSteps order={order} settings={settings} whatsapp={Boolean(helpLink)} />}

          {/* Order summary */}
          <section className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" data-testid="order-summary">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <ShoppingBag className="h-5 w-5 text-purple-800" /> Order summary
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items?.map((i) => (
                <li key={i.id} className="flex gap-3 py-3.5">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface">
                    {i.image_url ? <Image src={i.image_url} alt="" fill sizes="64px" className="object-cover" /> : <ProductImageFallback />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    {i.product_slug ? (
                      <Link href={`/product/${i.product_slug}`} className="font-semibold hover:text-purple-900">
                        {i.product_name}
                      </Link>
                    ) : (
                      <p className="font-semibold">{i.product_name}</p>
                    )}
                    {i.variant_name && <p className="mt-0.5 text-xs font-semibold text-purple-900">{i.variant_name}</p>}
                    <p className="mt-0.5 text-muted">
                      Qty {i.quantity} × {formatPKR(i.unit_price)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">{formatPKR(i.line_total)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-2 border-t border-line pt-4 text-sm">
              <SummaryRow label="Subtotal" value={formatPKR(order.subtotal)} />
              <SummaryRow label="Delivery" value={order.delivery_charge === 0 ? "Free" : formatPKR(order.delivery_charge)} />
              {order.discount > 0 && <SummaryRow label={`Discount${order.coupon_code ? ` (${order.coupon_code})` : ""}`} value={`−${formatPKR(order.discount)}`} />}
              <div className="flex items-baseline justify-between rounded-2xl bg-purple-50 px-4 py-3 text-base font-bold">
                <dt>Total</dt>
                <dd data-testid="order-total" className="font-display text-xl font-extrabold text-purple-950">
                  {formatPKR(order.total)}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="space-y-6 lg:self-start">
          {/* Delivery */}
          <section className="rounded-3xl border border-line bg-card p-5 text-sm shadow-card sm:p-6">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <MapPin className="h-5 w-5 text-purple-800" /> Delivering to
            </h2>
            <p className="mt-3 font-semibold">{order.customer_name}</p>
            <p className="text-muted">{formatPhone(order.phone)}</p>
            {order.email && <p className="text-muted">{order.email}</p>}
            <p className="mt-2 leading-6 text-ink">
              {order.address}
              <br />
              {order.city}, {order.province}
            </p>
            {order.notes && <p className="mt-2 text-muted">Note: {order.notes}</p>}
            {settings.delivery_estimate_text && !closed && (
              <p data-testid="delivery-estimate" className="mt-4 flex items-start gap-2 rounded-2xl bg-lime-50 px-3.5 py-3 text-ink">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-purple-900" />
                <span>{settings.delivery_estimate_text}</span>
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Status: full width, so the five steps have room on desktop */}
      <section className="mt-6 rounded-3xl border border-line bg-card p-5 shadow-card sm:p-6" data-testid="order-status">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xl font-extrabold">Status</h2>
          <Badge tone={ORDER_STATUS_TONE[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
          <Badge tone={PAYMENT_STATUS_TONE[order.payment_status]}>{PAYMENT_STATUS_LABEL[order.payment_status]}</Badge>
        </div>
        <OrderTimeline status={order.status} history={order.history ?? []} />
        {order.tracking_number && (
          <p className="mt-5 text-sm font-semibold text-purple-900">
            {order.courier ? `${order.courier} tracking number: ` : "Tracking number: "}
            {order.tracking_number}
          </p>
        )}
      </section>

      {/* Actions */}
      <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:justify-center" data-testid="confirmation-actions">
        <ButtonLink href={`/track-order?order=${encodeURIComponent(order.order_number)}`} size="lg">
          <PackageSearch className="h-4.5 w-4.5" /> Track your order
        </ButtonLink>
        {helpLink && (
          <ButtonLink href={helpLink} target="_blank" rel="noopener noreferrer" size="lg" variant="outline" data-testid="whatsapp-help">
            <WhatsAppIcon className="h-4.5 w-4.5 text-[#1f9d55]" /> Help on WhatsApp
          </ButtonLink>
        )}
        <ButtonLink href="/shop" size="lg" variant="ghost">
          Continue shopping
        </ButtonLink>
      </div>
      <p className="mt-3 text-center text-xs text-muted">To track your order you&apos;ll need the order number and the phone number used at checkout.</p>
    </div>
  );
}

/** What the customer does now, by payment method. Only facts the store has set; nothing promised beyond them. */
function NextSteps({ order, settings, whatsapp }: { order: Order; settings: StoreSettings; whatsapp: boolean }) {
  if (order.payment_method === "cod") {
    return (
      <section data-testid="next-steps" className="rounded-3xl border border-lime-500/40 bg-lime-50 p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold">
          <Banknote className="h-5 w-5 text-purple-900" /> Pay on delivery
        </h2>
        <p className="mt-2 text-[15px] text-ink-soft">
          {order.payment_status === "paid" ? (
            <>Your payment has been received. Thank you!</>
          ) : (
            <>
              Please pay the rider <strong className="text-ink">{formatPKR(order.total)}</strong> in cash when your order arrives.
            </>
          )}
        </p>
      </section>
    );
  }

  const waiting = order.payment_status === "awaiting_verification" || order.payment_status === "unpaid";
  const rows: [string, string | null][] = [
    ["Bank", settings.bank_name],
    ["Account title", settings.bank_account_title],
    ["Account number", settings.bank_account_number],
    ["IBAN", settings.bank_iban],
  ];
  return (
    <section data-testid="next-steps" className="rounded-3xl border border-purple-200 bg-purple-50 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-xl font-extrabold">
        <Building2 className="h-5 w-5 text-purple-900" /> {waiting ? "Complete your bank transfer" : PAYMENT_METHOD_LABEL[order.payment_method]}
      </h2>
      {waiting ? (
        <>
          <ol className="mt-3 space-y-2 text-[15px] text-ink-soft">
            <Step n={1}>
              Transfer <strong className="text-ink">{formatPKR(order.total)}</strong> to the account below.
            </Step>
            <Step n={2}>
              Write <strong className="text-ink">{order.order_number}</strong> as the payment reference.
            </Step>
            <Step n={3}>Keep your transfer receipt{whatsapp ? ", or send it to us on WhatsApp with your order number" : ""}.</Step>
          </ol>
          <dl className="mt-4 grid gap-2 rounded-2xl bg-card p-4 text-sm sm:grid-cols-2" data-testid="bank-details">
            {rows
              .filter((r): r is [string, string] => Boolean(r[1]))
              .map(([label, value]) => (
                <div key={label} className={label === "IBAN" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold">
                    <span className="select-all break-all" data-copy-source={value}>
                      {value}
                    </span>
                    {(label === "Account number" || label === "IBAN") && <CopyButton value={value} label={`Copy ${label.toLowerCase()}`} className="h-7 px-2.5" />}
                  </dd>
                </div>
              ))}
          </dl>
          {settings.bank_instructions && <p className="mt-3 text-sm text-ink-soft">{settings.bank_instructions}</p>}
          <p className="mt-3 text-sm text-muted">We process your order once the payment is verified.</p>
        </>
      ) : (
        <p className="mt-2 text-[15px] text-ink-soft">{PAYMENT_STATUS_LABEL[order.payment_status]}.</p>
      )}
    </section>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-purple-900 text-xs font-bold text-white">{n}</span>
      <span>{children}</span>
    </li>
  );
}

function SuccessMark() {
  return (
    <span className="relative mx-auto block h-20 w-20" aria-hidden>
      <span className="sk-success-halo absolute inset-0 rounded-full bg-lime-400" />
      <span className="sk-success-badge relative grid h-20 w-20 place-items-center rounded-full bg-lime-400 shadow-lift ring-8 ring-card/70">
        <svg viewBox="0 0 24 24" className="h-10 w-10" fill="none" stroke="#3d2e69" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
          <path className="sk-success-tick" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    </span>
  );
}

function isRecent(iso: string, minutes: number) {
  return Date.now() - new Date(iso).getTime() < minutes * 60_000;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between px-1">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
