import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { LogoMark } from "@/components/ui/logo";
import { getAdminOrder } from "@/lib/data/admin";
import { getStoreSettings } from "@/lib/data/settings";
import { formatPKR } from "@/lib/commerce/format";
import { formatPhone } from "@/lib/commerce/phone";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from "@/lib/commerce/status";
import { firstParam, formatDate } from "@/lib/utils";

export const metadata = { title: "Print order" };

/**
 * Printable invoice (?doc=invoice, default) or packing slip (?doc=slip, no prices).
 * Admin only: the admin layout and getAdminOrder() both check is_admin.
 */
export default async function PrintOrderPage({ params, searchParams }: PageProps<"/admin/orders/[id]/print">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const slip = firstParam((await searchParams).doc) === "slip";
  const [order, settings] = await Promise.all([getAdminOrder(id), getStoreSettings()]);
  if (!order) notFound();
  const title = slip ? "Packing slip" : "Invoice";
  const items = order.items ?? [];
  const units = items.reduce((n, i) => n + i.quantity, 0);
  const contact = [settings.contact_phone && formatPhone(settings.contact_phone), settings.whatsapp_number && `WhatsApp ${formatPhone(settings.whatsapp_number)}`, settings.contact_email]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/admin/orders/${order.id}`} className="text-sm font-medium text-muted hover:text-ink">
          ← {order.order_number}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/orders/${order.id}/print${slip ? "" : "?doc=slip"}`}
            className="inline-flex h-10 items-center rounded-xl border border-line bg-card px-4 text-sm font-semibold hover:bg-surface"
          >
            {slip ? "Invoice" : "Packing slip"}
          </Link>
          <PrintButton label={`Print ${title.toLowerCase()}`} />
        </div>
      </div>

      <article data-doc={slip ? "slip" : "invoice"} className="rounded-2xl border border-line bg-white p-8 text-ink print:rounded-none print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-6 border-b border-line pb-5">
          <div className="flex items-center gap-3">
            <LogoMark className="h-10 w-10" />
            <div>
              <p className="font-display text-xl font-extrabold">{settings.store_name}</p>
              {settings.business_address && <p className="text-xs text-muted">{settings.business_address}</p>}
              {contact && <p className="text-xs text-muted">{contact}</p>}
            </div>
          </div>
          <div className="text-right">
            <h1 className="text-2xl font-extrabold">{title}</h1>
            <p className="font-semibold">{order.order_number}</p>
            <p className="text-xs text-muted">Placed {formatDate(order.created_at, true)}</p>
          </div>
        </header>

        <section className="grid gap-6 border-b border-line py-5 sm:grid-cols-2 print:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{slip ? "Deliver to" : "Bill to"}</p>
            <p className={slip ? "mt-1 text-lg font-bold" : "mt-1 font-semibold"}>{order.customer_name}</p>
            <p className={slip ? "text-base" : "text-sm"}>{formatPhone(order.phone)}</p>
            <p className={slip ? "mt-1 text-base leading-6" : "mt-1 text-sm leading-6"}>
              {order.address}
              <br />
              {order.city}, {order.province}
            </p>
          </div>
          <div className="text-sm sm:text-right print:text-right">
            <p>
              <span className="text-muted">Payment: </span>
              {PAYMENT_METHOD_LABEL[order.payment_method]}
              {!slip && ` · ${PAYMENT_STATUS_LABEL[order.payment_status]}`}
            </p>
            {slip && order.payment_method === "cod" && order.payment_status !== "paid" && (
              <p className="mt-1 text-base font-extrabold">Collect on delivery: {formatPKR(order.total)}</p>
            )}
            <p className="mt-1">
              <span className="text-muted">Status: </span>
              {ORDER_STATUS_LABEL[order.status]}
            </p>
            {(order.courier || order.tracking_number) && (
              <p className="mt-1">
                <span className="text-muted">Courier: </span>
                {[order.courier, order.tracking_number].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </section>

        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              {slip && <th className="w-8 py-2" aria-label="Packed" />}
              <th className="py-2">Item</th>
              <th className="py-2">SKU</th>
              <th className="py-2 text-right">Qty</th>
              {!slip && <th className="py-2 text-right">Unit price</th>}
              {!slip && <th className="py-2 text-right">Amount</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-b border-line/70 align-top">
                {slip && (
                  <td className="py-2.5">
                    <span className="inline-block h-4 w-4 rounded border border-ink/60" />
                  </td>
                )}
                <td className="py-2.5 pr-3">
                  {i.product_name}
                  {i.variant_name && <span className="font-semibold"> · {i.variant_name}</span>}
                </td>
                <td className="py-2.5 pr-3 text-muted">{i.sku ?? "—"}</td>
                <td className="py-2.5 text-right font-semibold">{i.quantity}</td>
                {!slip && <td className="py-2.5 text-right">{formatPKR(i.unit_price)}</td>}
                {!slip && <td className="py-2.5 text-right">{formatPKR(i.line_total)}</td>}
              </tr>
            ))}
          </tbody>
        </table>

        {slip ? (
          <p className="mt-4 text-sm">
            <span className="font-semibold">{units}</span> item{units === 1 ? "" : "s"} in {items.length} line{items.length === 1 ? "" : "s"}
          </p>
        ) : (
          <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPKR(order.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatPKR(order.delivery_charge)}</dd></div>
            {order.discount > 0 && (
              <div className="flex justify-between"><dt className="text-muted">Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}</dt><dd>−{formatPKR(order.discount)}</dd></div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold"><dt>Total</dt><dd>{formatPKR(order.total)}</dd></div>
          </dl>
        )}

        {order.notes && <p className="mt-5 rounded-lg border border-line p-3 text-sm">Customer note: {order.notes}</p>}

        <footer className="mt-8 border-t border-line pt-4 text-center text-xs text-muted">
          {slip ? "Please check the items before handing over the parcel." : `Thank you for shopping with ${settings.store_name}.`}
        </footer>
      </article>
    </div>
  );
}
