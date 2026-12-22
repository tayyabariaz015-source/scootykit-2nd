import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CalendarCheck,
  CircleSlash,
  Clock,
  FilePen,
  HandCoins,
  Info,
  MessageSquare,
  PackageX,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";
import { Panel } from "@/components/admin/ui";
import { formatPKR } from "@/lib/commerce/format";
import { orDash, type DashboardRange } from "@/lib/commerce/dashboard";
import { getDashboardData } from "@/lib/data/admin-dashboard";
import { CATEGORY_COLORS, DonutChart, OrdersPerDayChart, STATUS_COLORS } from "./charts";
import { DashboardHero, DashboardTopBar } from "./hero";
import { KpiCard, type KpiTone } from "./kpi-card";
import { ActivityList, LowStockList, RecentOrdersList } from "./lists";

const count = (n: number) => n.toLocaleString("en-PK");
const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

function ViewAll({ href, children = "View all" }: { href: string; children?: string }) {
  return (
    <Link href={href} className="text-sm font-semibold text-purple-900 hover:underline">
      {children}
    </Link>
  );
}

export async function Dashboard({ range }: { range: DashboardRange }) {
  const data = await getDashboardData(range);
  const now = new Date();
  const k = data.kpi;
  const today = range.today;
  const toShip = k.confirmed !== null && k.processing !== null ? k.confirmed + k.processing : null;

  const cards: { id: string; label: string; value: string; hint?: string; icon: typeof Banknote; tone: KpiTone; href: string }[] = [
    // row 1: today's orders and what needs doing
    { id: "today-orders", label: "Today's orders", value: orDash(k.todayOrders, count), hint: "Placed today", icon: ShoppingCart, tone: "purple", href: `/admin/orders?from=${today}&to=${today}` },
    { id: "today-sales", label: "Today's sales", value: orDash(k.todaySales, formatPKR), hint: "Order value placed today", icon: Banknote, tone: "lime", href: `/admin/orders?from=${today}&to=${today}` },
    { id: "pending", label: "Pending orders", value: orDash(k.pending, count), hint: "Need confirming", icon: Clock, tone: "amber", href: "/admin/orders?status=pending" },
    {
      id: "to-ship",
      label: "To ship",
      value: orDash(toShip, count),
      hint: k.confirmed !== null && k.processing !== null ? `${count(k.confirmed)} confirmed · ${count(k.processing)} processing` : undefined,
      icon: Truck,
      tone: "violet",
      href: "/admin/orders?status=confirmed",
    },
    { id: "closed-today", label: "Cancelled / returned today", value: orDash(k.closedToday, count), hint: "Status changed today", icon: CircleSlash, tone: "red", href: "/admin/orders?status=cancelled" },
    { id: "aov", label: "Average order value", value: orDash(k.averageOrder, formatPKR), hint: "Last 30 days", icon: CalendarCheck, tone: "ink", href: "/admin/reports" },
    // row 2: money to collect and store health
    {
      id: "cod",
      label: "COD to collect",
      value: orDash(k.codToCollect, formatPKR),
      hint: k.codOrders !== null ? `${plural(k.codOrders, "order")} shipped or delivered, unpaid` : undefined,
      icon: HandCoins,
      tone: "lime",
      href: "/admin/orders?method=cod&payment=unpaid",
    },
    {
      id: "customers",
      label: "Customers",
      value: orDash(k.customers, count),
      hint: k.newCustomersToday !== null ? `+${count(k.newCustomersToday)} new today` : undefined,
      icon: Users,
      tone: "purple",
      href: "/admin/customers",
    },
    { id: "low-stock", label: "Low stock items", value: orDash(k.lowStock, count), hint: "At or below reorder level", icon: AlertTriangle, tone: "amber", href: "/admin/inventory?low=1" },
    { id: "out-of-stock", label: "Out of stock items", value: orDash(k.outOfStock, count), hint: "Published, 0 left", icon: PackageX, tone: "red", href: "/admin/inventory?low=1" },
    { id: "drafts", label: "Draft products", value: orDash(k.drafts, count), hint: "Not shown in the store", icon: FilePen, tone: "lavender", href: "/admin/products?status=draft" },
    { id: "unread", label: "Unread messages", value: orDash(k.unread, count), hint: "Contact form", icon: MessageSquare, tone: "violet", href: "/admin/messages" },
  ];

  return (
    <div data-dashboard>
      <DashboardTopBar orderingEnabled={data.orderingEnabled} />
      <DashboardHero data={data} now={now} />

      <h2 className="sr-only">Key numbers</h2>
      <div data-section="kpis" className="mt-5 grid grid-cols-1 gap-4 *:min-w-0 min-[360px]:grid-cols-2 min-[768px]:grid-cols-3 min-[1280px]:grid-cols-4 min-[1400px]:grid-cols-6">
        {cards.map((c) => (
          <KpiCard key={c.id} testId={c.id} label={c.label} value={c.value} hint={c.hint} icon={c.icon} tone={c.tone} href={c.href} />
        ))}
      </div>

      <div data-section="charts" className="mt-6 grid gap-6 *:min-w-0 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Orders per day" actions={<span className="text-xs text-muted">Last 14 days</span>}>
          <OrdersPerDayChart data={data.ordersPerDay} today={today} />
        </Panel>
        <Panel title="Sales by category" actions={<span className="text-xs text-muted">This month</span>}>
          <DonutChart
            name="category-sales"
            what="sales by category"
            data={data.categorySales}
            colors={CATEGORY_COLORS}
            centerValue={(t) => formatPKR(t)}
            centerLabel="this month"
            format={formatPKR}
            empty="No sales this month yet."
          />
        </Panel>
        <Panel title="Order status" actions={<span className="text-xs text-muted">All orders</span>} className="md:col-span-2 xl:col-span-1">
          <DonutChart
            name="order-status"
            what="order statuses"
            data={data.statusBreakdown}
            colors={STATUS_COLORS}
            centerValue={(t) => count(t)}
            centerLabel="orders"
            format={count}
            empty="No orders yet."
          />
        </Panel>
      </div>

      <div data-section="lists" className="mt-6 grid gap-6 *:min-w-0 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Low stock products" actions={<ViewAll href="/admin/inventory?low=1">Inventory</ViewAll>} bodyClassName="p-0">
          <LowStockList rows={data.lowStock} />
        </Panel>
        <Panel title="Recent orders" actions={<ViewAll href="/admin/orders" />} bodyClassName="p-0">
          <RecentOrdersList rows={data.recentOrders} now={now} />
        </Panel>
        <Panel title="Recent activity" bodyClassName="p-0" className="md:col-span-2 xl:col-span-1">
          <ActivityList items={data.activity} now={now} />
        </Panel>
      </div>

      <p data-section="footnote" className="mt-6 flex items-start gap-2 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          All amounts in PKR, days in Pakistan time. Sales, daily order counts and the average order value leave out cancelled and returned orders.
          Draft products can&apos;t be ordered, so they never count in sales; sales made before a product was archived still count.
        </span>
      </p>
    </div>
  );
}
