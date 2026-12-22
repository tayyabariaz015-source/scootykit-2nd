import Image from "next/image";
import Link from "next/link";
import { Boxes, Package, ShoppingBag, UserPlus, type LucideIcon, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/misc";
import { formatPKR } from "@/lib/commerce/format";
import { firstName, relativeTime, type ActivityItem, type ActivityKind } from "@/lib/commerce/dashboard";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/lib/commerce/status";
import type { DashboardData } from "@/lib/data/admin-dashboard";
import { cn } from "@/lib/utils";

function Note({ children }: { children: string }) {
  return (
    <p data-empty className="px-5 py-8 text-center text-sm text-muted">
      {children}
    </p>
  );
}

export function LowStockList({ rows }: { rows: DashboardData["lowStock"] }) {
  if (!rows) return <Note>Couldn&apos;t load stock. Refresh the page to try again.</Note>;
  if (rows.length === 0) return <Note>All published products are above their reorder level.</Note>;
  return (
    <ul data-list="low-stock" className="divide-y divide-line">
      {rows.map((p) => (
        <li key={p.id} data-row className="flex items-center gap-3 px-5 py-3">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface">
            {p.image ? <Image src={p.image} alt="" fill sizes="44px" className="object-cover" /> : <Package className="h-5 w-5 text-muted" aria-hidden="true" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</span>
            <span className="text-xs text-muted tabular-nums">Stock: {p.stock}</span>
          </span>
          <Badge tone={p.stock === 0 ? "danger" : "warning"}>{p.stock === 0 ? "Out" : "Low"}</Badge>
          <Link href={`/admin/products/${p.id}`} className="shrink-0 text-sm font-semibold text-purple-900 hover:underline" aria-label={`View ${p.name}`}>
            View
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RecentOrdersList({ rows, now }: { rows: DashboardData["recentOrders"]; now: Date }) {
  if (!rows) return <Note>Couldn&apos;t load orders. Refresh the page to try again.</Note>;
  if (rows.length === 0) return <Note>No orders yet.</Note>;
  return (
    <ul data-list="recent-orders" className="divide-y divide-line">
      {rows.map((o) => (
        <li key={o.id} data-row data-order={o.order_number}>
          <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface/60">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{o.order_number}</span>
              <span className="block truncate text-xs text-muted">
                {firstName(o.customer_name)} · {relativeTime(o.created_at, now)}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-sm font-bold tabular-nums">{formatPKR(o.total)}</span>
              <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</Badge>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const KIND: Record<ActivityKind, { icon: LucideIcon; className: string }> = {
  order: { icon: ShoppingBag, className: "bg-lime-100 text-ink" },
  status: { icon: RefreshCw, className: "bg-purple-100 text-purple-900" },
  stock: { icon: Boxes, className: "bg-amber-50 text-amber-700" },
  customer: { icon: UserPlus, className: "bg-purple-50 text-purple-500" },
};

export function ActivityList({ items, now }: { items: ActivityItem[] | null; now: Date }) {
  if (!items) return <Note>Couldn&apos;t load recent activity. Refresh the page to try again.</Note>;
  if (items.length === 0) return <Note>No activity yet.</Note>;
  return (
    <ol data-list="activity" className="divide-y divide-line">
      {items.map((a) => {
        const k = KIND[a.kind];
        const body = (
          <>
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", k.className)} aria-hidden="true">
              <k.icon className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{a.title}</span>
              <span className="block truncate text-xs text-muted">{a.detail}</span>
            </span>
            <time dateTime={a.at} className="shrink-0 text-right text-[11px] text-muted">
              {relativeTime(a.at, now)}
            </time>
          </>
        );
        return (
          <li key={a.id} data-row data-kind={a.kind}>
            {a.href ? (
              <Link href={a.href} className="flex items-center gap-3 px-5 py-3 hover:bg-surface/60">
                {body}
              </Link>
            ) : (
              <div className="flex items-center gap-3 px-5 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
