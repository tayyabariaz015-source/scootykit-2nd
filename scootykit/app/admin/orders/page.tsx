import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { AdminFilterBar, filterSelectClass } from "@/components/admin/admin-search";
import { AdminHeader, Table, Td, Th } from "@/components/admin/ui";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { getAdminOrders } from "@/lib/data/admin";
import { formatPKR } from "@/lib/commerce/format";
import { formatPhone } from "@/lib/commerce/phone";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUSES,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_TONE,
} from "@/lib/commerce/status";
import { formatDate } from "@/lib/utils";
import { parseOrderFilters } from "@/lib/validation/admin-filters";

export const metadata = { title: "Orders" };

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const { q, status, payment, method, from, to, page } = parseOrderFilters(sp);
  const { rows, total, pageCount } = await getAdminOrders({ q, status, payment, method, from, to, page });
  const filtered = Boolean(q || status || payment || method || from || to);

  return (
    <>
      <AdminHeader title="Orders" description={`${total} order${total === 1 ? "" : "s"}`} />
      <AdminFilterBar action="/admin/orders" q={q} placeholder="Order number, name, phone, city or tracking number…">
        <select name="status" defaultValue={status} className={filterSelectClass} aria-label="Order status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select name="payment" defaultValue={payment} className={filterSelectClass} aria-label="Payment status">
          <option value="">All payments</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PAYMENT_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <select name="method" defaultValue={method} className={filterSelectClass} aria-label="Payment method">
          <option value="">All methods</option>
          <option value="cod">{PAYMENT_METHOD_LABEL.cod}</option>
          <option value="bank_transfer">{PAYMENT_METHOD_LABEL.bank_transfer}</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          From
          <input type="date" name="from" defaultValue={from} className={filterSelectClass} aria-label="Placed from" />
        </label>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          To
          <input type="date" name="to" defaultValue={to} className={filterSelectClass} aria-label="Placed until" />
        </label>
      </AdminFilterBar>
      {filtered && (
        <p className="-mt-2 mb-4 text-sm">
          <Link href="/admin/orders" className="font-semibold text-purple-900 hover:underline">
            Clear filters
          </Link>
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyState icon={ShoppingCart} title={filtered ? "No orders match" : "No orders yet"} description={filtered ? "Try a different search or filter." : "Orders placed on the store will appear here."} />
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Payment</Th>
                <Th>Status</Th>
                <Th className="text-right">Total</Th>
              </tr>
            </thead>
            <tbody>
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
                    <p className="text-xs text-muted">
                      {formatPhone(o.phone)} · {o.city}
                    </p>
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
          <Pagination page={page} pageCount={pageCount} basePath="/admin/orders" params={{ q: q || undefined, status: status || undefined, payment: payment || undefined, method: method || undefined, from: from || undefined, to: to || undefined }} />
        </>
      )}
    </>
  );
}
