import type { ReactNode } from "react";
import Link from "next/link";
import { Banknote, Download, PackageCheck, ShoppingCart, Undo2 } from "lucide-react";
import { SalesChart } from "@/components/admin/sales-chart";
import { AdminHeader, Panel, StatCard, Td, Th } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/misc";
import { formatPKR } from "@/lib/commerce/format";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, PAYMENT_METHOD_LABEL } from "@/lib/commerce/status";
import { getSalesReport } from "@/lib/data/admin";
import { addDays, parseReportRange, pkToday } from "@/lib/validation/admin-filters";
import { formatDate } from "@/lib/utils";
import type { OrderStatus, PaymentMethod } from "@/types";

export const metadata = { title: "Sales report" };

function MiniTable({ children }: { children: ReactNode }) {
  return <table className="w-full text-left text-sm">{children}</table>;
}

function presets(today: string) {
  const [y, m] = today.split("-").map(Number);
  const monthStart = `${today.slice(0, 7)}-01`;
  const prevMonthStart = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
  return [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: addDays(today, -6), to: today },
    { label: "Last 30 days", from: addDays(today, -29), to: today },
    { label: "This month", from: monthStart, to: today },
    { label: "Last month", from: prevMonthStart, to: addDays(monthStart, -1) },
    { label: "Last 12 months", from: addDays(today, -364), to: today },
  ];
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const sp = await searchParams;
  const { from, to } = parseReportRange(sp);
  const today = pkToday();
  const res = await getSalesReport(from, to);
  const qs = new URLSearchParams({ from, to }).toString();

  return (
    <>
      <AdminHeader
        title="Sales report"
        description={`${formatDate(from)} – ${formatDate(to)} · Pakistan time`}
        actions={
          "report" in res ? (
            <ButtonLink href={`/admin/reports/export?${qs}`} variant="outline" size="sm" prefetch={false}>
              <Download className="h-4 w-4" /> Download CSV
            </ButtonLink>
          ) : undefined
        }
      />

      <form action="/admin/reports" className="mb-3 flex flex-wrap items-end gap-3" data-testid="report-range">
        <label className="text-sm font-semibold">
          From
          <input type="date" name="from" defaultValue={from} max={today} className="mt-1 block h-11 rounded-xl border border-line bg-card px-3 text-sm" />
        </label>
        <label className="text-sm font-semibold">
          To
          <input type="date" name="to" defaultValue={to} max={today} className="mt-1 block h-11 rounded-xl border border-line bg-card px-3 text-sm" />
        </label>
        <button type="submit" className="h-11 rounded-xl bg-purple-900 px-5 text-sm font-semibold text-white hover:bg-purple-950">
          Show
        </button>
      </form>
      <div className="mb-6 flex flex-wrap gap-2">
        {presets(today).map((p) => {
          const active = p.from === from && p.to === to;
          return (
            <Link
              key={p.label}
              href={`/admin/reports?from=${p.from}&to=${p.to}`}
              aria-current={active ? "page" : undefined}
              className={active ? "rounded-full bg-purple-900 px-3 py-1 text-xs font-semibold text-white" : "rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold hover:border-purple-800/40"}
            >
              {p.label}
            </Link>
          );
        })}
      </div>

      {"error" in res ? (
        <Alert tone="danger" title="Report unavailable">
          {res.error}
        </Alert>
      ) : (
        <div className="space-y-6" data-testid="sales-report">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Order value" value={formatPKR(res.report.gross_revenue)} icon={Banknote} tone="emerald" hint="Excludes cancelled and returned" />
            <StatCard label="Collected" value={formatPKR(res.report.collected_revenue)} icon={PackageCheck} tone="emerald" hint="Paid or delivered orders" />
            <StatCard label="Orders placed" value={res.report.placed_orders} icon={ShoppingCart} hint={`${res.report.units} units · average ${formatPKR(res.report.average_order)}`} />
            <StatCard
              label="Cancelled / returned"
              value={`${res.report.cancelled_orders} / ${res.report.returned_orders}`}
              icon={Undo2}
              tone="coral"
              hint={`${res.report.orders} orders in total`}
            />
          </div>

          <Panel title="Daily order value">
            <SalesChart data={res.report.daily} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Money breakdown" bodyClassName="p-0">
              <MiniTable>
                <tbody>
                  <tr>
                    <Td>Items subtotal</Td>
                    <Td className="text-right">{formatPKR(res.report.items_subtotal)}</Td>
                  </tr>
                  <tr>
                    <Td>Delivery charges</Td>
                    <Td className="text-right">{formatPKR(res.report.delivery_charges)}</Td>
                  </tr>
                  <tr>
                    <Td>Discounts</Td>
                    <Td className="text-right">−{formatPKR(res.report.discounts)}</Td>
                  </tr>
                  <tr>
                    <Td className="font-semibold">Order value</Td>
                    <Td className="text-right font-semibold">{formatPKR(res.report.gross_revenue)}</Td>
                  </tr>
                </tbody>
              </MiniTable>
            </Panel>
            <Panel title="Orders by status and payment" bodyClassName="space-y-4">
              <div className="flex flex-wrap gap-2">
                {Object.keys(res.report.by_status).length === 0 ? (
                  <p className="text-sm text-muted">No orders in this period.</p>
                ) : (
                  Object.entries(res.report.by_status).map(([s, n]) => (
                    <Link key={s} href={`/admin/orders?status=${s}&from=${from}&to=${to}`}>
                      <Badge tone={ORDER_STATUS_TONE[s as OrderStatus] ?? "neutral"}>
                        {ORDER_STATUS_LABEL[s as OrderStatus] ?? s}: {n}
                      </Badge>
                    </Link>
                  ))
                )}
              </div>
              {Object.entries(res.report.by_payment_method).map(([m, v]) => (
                <p key={m} className="flex justify-between text-sm">
                  <span>{PAYMENT_METHOD_LABEL[m as PaymentMethod] ?? m}</span>
                  <span className="text-muted">
                    {v.orders} order{v.orders === 1 ? "" : "s"} · {formatPKR(v.revenue)}
                  </span>
                </p>
              ))}
            </Panel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Top products" bodyClassName="p-0">
              {res.report.top_products.length === 0 ? (
                <p className="p-5 text-sm text-muted">No sales in this period.</p>
              ) : (
                <MiniTable>
                  <thead>
                    <tr>
                      <Th>Product</Th>
                      <Th className="text-right">Units</Th>
                      <Th className="text-right">Value</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.report.top_products.map((p) => (
                      <tr key={p.name}>
                        <Td>{p.name}</Td>
                        <Td className="text-right">{p.units}</Td>
                        <Td className="text-right">{formatPKR(p.revenue)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </MiniTable>
              )}
            </Panel>
            <Panel title="Top cities" bodyClassName="p-0">
              {res.report.top_cities.length === 0 ? (
                <p className="p-5 text-sm text-muted">No orders in this period.</p>
              ) : (
                <MiniTable>
                  <thead>
                    <tr>
                      <Th>City</Th>
                      <Th className="text-right">Orders</Th>
                      <Th className="text-right">Value</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.report.top_cities.map((c) => (
                      <tr key={c.city}>
                        <Td>{c.city}</Td>
                        <Td className="text-right">{c.orders}</Td>
                        <Td className="text-right">{formatPKR(c.revenue)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </MiniTable>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
