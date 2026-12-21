import Link from "next/link";
import { notFound } from "next/navigation";
import { Banknote, CalendarDays, ShoppingCart } from "lucide-react";
import { AdminHeader, Panel, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { Badge } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { getAdminCustomer, getAdminOrders } from "@/lib/data/admin";
import { formatPKR } from "@/lib/commerce/format";
import { formatPhone } from "@/lib/commerce/phone";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_STATUS_TONE } from "@/lib/commerce/status";
import { firstParam, formatDate } from "@/lib/utils";
import type { OrderStatus } from "@/types";

export const metadata = { title: "Customer" };

/** One registered customer: contact details, saved addresses and every order of the account. Read-only. */
export default async function CustomerPage({ params, searchParams }: PageProps<"/admin/customers/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const customer = await getAdminCustomer(id);
  if (!customer) notFound();
  const page = Math.min(Math.max(Number(firstParam(sp.page)) || 1, 1), 10000);
  const { rows, pageCount } = await getAdminOrders({ userId: customer.id, page, pageSize: 20 });

  return (
    <>
      <AdminHeader
        title={customer.full_name || customer.email || "Customer"}
        description={`Account since ${formatDate(customer.created_at)}`}
        back={{ href: "/admin/customers", label: "Customers" }}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Orders" value={customer.orders} icon={ShoppingCart} hint={customer.last ? `Last: ${formatDate(customer.last)}` : "No orders yet"} />
        <StatCard label="Spent" value={formatPKR(customer.spent)} icon={Banknote} tone="emerald" hint="Excludes cancelled and returned" />
        <StatCard label="First order" value={customer.first ? formatDate(customer.first) : "—"} icon={CalendarDays} tone="amber" />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Contact">
          <dl className="grid gap-3 text-sm" data-testid="customer-contact">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Email</dt>
              <dd>{customer.email ? <a href={`mailto:${customer.email}`} className="hover:text-purple-900">{customer.email}</a> : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Phone</dt>
              <dd>{customer.phone ? formatPhone(customer.phone) : "—"}</dd>
            </div>
            {Object.keys(customer.byStatus).length > 0 && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Orders by status</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {Object.entries(customer.byStatus).map(([s, n]) => (
                    <Badge key={s} tone={ORDER_STATUS_TONE[s as OrderStatus] ?? "neutral"}>
                      {ORDER_STATUS_LABEL[s as OrderStatus] ?? s}: {n}
                    </Badge>
                  ))}
                </dd>
              </div>
            )}
            {customer.guestOrdersSamePhone > 0 && customer.phone && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Guest orders with this phone</dt>
                <dd>
                  <Link href={`/admin/orders?q=${customer.phone}`} className="font-semibold text-purple-800 hover:underline">
                    {customer.guestOrdersSamePhone} order{customer.guestOrdersSamePhone === 1 ? "" : "s"}
                  </Link>{" "}
                  <span className="text-muted">placed without signing in. They may be someone else&apos;s and are not counted above.</span>
                </dd>
              </div>
            )}
          </dl>
        </Panel>
        <Panel title={`Saved addresses (${customer.addresses.length})`}>
          {customer.addresses.length === 0 ? (
            <p className="text-sm text-muted">No saved addresses.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {customer.addresses.map((a) => (
                <li key={a.id} className="rounded-xl border border-line p-3">
                  <p className="font-semibold">
                    {a.label} {a.is_default && <Badge tone="purple" className="ml-1">Default</Badge>}
                  </p>
                  <p>
                    {a.full_name} · {formatPhone(a.phone)}
                  </p>
                  <p className="text-muted">
                    {a.address_line}, {a.city}, {a.province}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <h2 className="mb-3 text-lg font-bold">Order history</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">This account has no orders.</p>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Delivered to</Th>
                <Th>Payment</Th>
                <Th>Status</Th>
                <Th className="text-right">Total</Th>
              </tr>
            </thead>
            <tbody data-testid="customer-orders">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-surface/60">
                  <Td>
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-purple-900">
                      {o.order_number}
                    </Link>
                    <p className="text-xs text-muted">{formatDate(o.created_at, true)}</p>
                  </Td>
                  <Td>
                    <p className="font-medium">{o.customer_name}</p>
                    <p className="text-xs text-muted">{o.city}</p>
                  </Td>
                  <Td>
                    <p className="text-xs text-muted">{PAYMENT_METHOD_LABEL[o.payment_method]}</p>
                    <Badge tone={PAYMENT_STATUS_TONE[o.payment_status]}>{PAYMENT_STATUS_LABEL[o.payment_status]}</Badge>
                  </Td>
                  <Td>
                    <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                  </Td>
                  <Td className="text-right font-semibold">{formatPKR(o.total)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page} pageCount={pageCount} basePath={`/admin/customers/${customer.id}`} params={{}} />
        </>
      )}
    </>
  );
}
