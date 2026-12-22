import { formatPKR } from "@/lib/commerce/format";
import { barPercent, donutArcs, linePoints, pathOf, shortDay, type Slice } from "@/lib/commerce/dashboard";
import { cn } from "@/lib/utils";

// Brand colours (globals.css): lime #D0FF00 / #B7E600, purple #55428B / #7B66BA / #3D2E69, lavender #D5CAEF, ink #24242A
const LIME = "#D0FF00";
const LAVENDER = "#D5CAEF";

function Unavailable({ dark, what }: { dark?: boolean; what: string }) {
  return (
    <div className={cn("grid h-40 place-items-center rounded-xl px-4 text-center text-sm", dark ? "bg-white/5 text-purple-100" : "bg-surface text-muted")}>
      Couldn&apos;t load {what}. Refresh the page to try again.
    </div>
  );
}

function Empty({ dark, children }: { dark?: boolean; children: string }) {
  return (
    <div data-empty className={cn("grid h-40 place-items-center rounded-xl px-4 text-center text-sm", dark ? "bg-white/5 text-purple-100" : "bg-surface text-muted")}>
      {children}
    </div>
  );
}

const W = 300;
const H = 120;

/** Hero: sales (Rs, lime) and orders (count, lavender) per day, each on its own scale. */
export function TrendChart({ data }: { data: { day: string; orders: number; revenue: number }[] | null }) {
  if (!data) return <Unavailable dark what="sales" />;
  const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
  const totalOrders = data.reduce((s, d) => s + d.orders, 0);
  const maxRevenue = Math.max(0, ...data.map((d) => d.revenue));
  const maxOrders = Math.max(0, ...data.map((d) => d.orders));
  const sales = linePoints(data.map((d) => d.revenue), W, H);
  const orders = linePoints(data.map((d) => d.orders), W, H);
  const mid = data.length > 2 ? data[Math.floor((data.length - 1) / 2)] : null;

  return (
    <div data-chart="trend" data-points={data.length}>
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1">
        <p className="text-sm text-purple-100">
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: LIME }} />
          Sales <span data-total="revenue" className="font-display font-extrabold text-white tabular-nums">{formatPKR(totalRevenue)}</span>
        </p>
        <p className="text-sm text-purple-100">
          <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: LAVENDER }} />
          Orders <span data-total="orders" className="font-display font-extrabold text-white tabular-nums">{totalOrders}</span>
        </p>
      </div>
      {totalOrders === 0 && totalRevenue === 0 ? (
        <Empty dark>No orders in this period yet.</Empty>
      ) : (
        <>
          <div className="flex justify-between text-[11px] font-medium text-purple-200 tabular-nums">
            <span>{formatPKR(maxRevenue)}</span>
            <span>
              {maxOrders} order{maxOrders === 1 ? "" : "s"}
            </span>
          </div>
          <div className="relative mt-1 h-36 sm:h-40">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {[0, 0.5, 1].map((f) => (
                <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="white" strokeOpacity="0.12" vectorEffect="non-scaling-stroke" />
              ))}
              <path d={`${pathOf(sales)} L${W},${H} L0,${H} Z`} fill={LIME} fillOpacity="0.1" />
              <path d={pathOf(orders)} fill="none" stroke={LAVENDER} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d={pathOf(sales)} fill="none" stroke={LIME} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {data.map((d, i) => (
              <span
                key={d.day}
                title={`${shortDay(d.day)}: ${formatPKR(d.revenue)} · ${d.orders} order${d.orders === 1 ? "" : "s"}`}
                className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-purple-950"
                style={{ left: `${(sales[i].x / W) * 100}%`, top: `${(sales[i].y / H) * 100}%`, background: LIME }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-purple-200">
            <span>{shortDay(data[0].day)}</span>
            {mid && <span className="hidden sm:inline">{shortDay(mid.day)}</span>}
            <span>{shortDay(data[data.length - 1].day)}</span>
          </div>
          <table className="sr-only">
            <caption>Sales and orders per day</caption>
            <thead>
              <tr>
                <th>Day</th>
                <th>Sales</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td>{formatPKR(d.revenue)}</td>
                  <td>{d.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

/** Hero: best sellers by order value, as horizontal bars. */
export function TopProductsChart({ data }: { data: { name: string; units: number; revenue: number }[] | null }) {
  if (!data) return <Unavailable dark what="top products" />;
  if (data.length === 0) return <Empty dark>No sales in this period yet.</Empty>;
  const max = Math.max(0, ...data.map((p) => p.revenue));
  return (
    <ol data-chart="top-products" className="space-y-3.5">
      {data.map((p, i) => (
        <li key={`${p.name}-${i}`} data-bar>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="line-clamp-1 font-medium text-white" title={p.name}>
              {p.name}
            </span>
            <span className="shrink-0 text-xs text-purple-100 tabular-nums">
              <span className="font-bold text-white">{formatPKR(p.revenue)}</span> · {p.units} sold
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full" style={{ width: `${barPercent(p.revenue, max)}%`, background: i === 0 ? LIME : "#B7E600", opacity: 1 - i * 0.12 }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Orders per day as vertical bars; today in lime. */
export function OrdersPerDayChart({ data, today }: { data: { day: string; orders: number }[] | null; today: string }) {
  if (!data) return <Unavailable what="orders" />;
  const total = data.reduce((s, d) => s + d.orders, 0);
  const max = Math.max(0, ...data.map((d) => d.orders));
  return (
    <div data-chart="orders-per-day" data-points={data.length}>
      <p className="mb-4 text-sm text-muted">
        <span data-total="orders" className="font-display text-xl font-extrabold text-ink tabular-nums">
          {total}
        </span>{" "}
        order{total === 1 ? "" : "s"} placed
      </p>
      {total === 0 ? (
        <Empty>No orders in the last 14 days.</Empty>
      ) : (
        <>
          <div className="flex h-48 items-end gap-1 sm:gap-1.5" role="img" aria-label={`Orders per day: ${data.map((d) => `${shortDay(d.day)} ${d.orders}`).join(", ")}`}>
            {data.map((d) => (
              <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${shortDay(d.day)}: ${d.orders} order${d.orders === 1 ? "" : "s"}`}>
                {d.orders > 0 && <span className="mb-1 text-[10px] font-bold text-ink-soft tabular-nums">{d.orders}</span>}
                <div
                  data-bar
                  className={cn("w-full rounded-t-[4px]", d.day === today ? "bg-lime-500" : "bg-purple-500")}
                  style={{ height: `${max > 0 ? Math.max((d.orders / max) * 85, d.orders > 0 ? 4 : 1) : 1}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-muted">
            <span>{shortDay(data[0].day)}</span>
            <span>Today</span>
          </div>
        </>
      )}
    </div>
  );
}

export const CATEGORY_COLORS = ["#55428B", "#B7E600", "#7B66BA", "#24242A", "#A796D8", "#D5CAEF"];
export const STATUS_COLORS: Record<string, string> = {
  pending: "#B7E600",
  confirmed: "#D5CAEF",
  processing: "#A796D8",
  shipped: "#7B66BA",
  delivered: "#55428B",
  cancelled: "#24242A",
  returned: "#9C98A6",
};

const R = 48;
const STROKE = 13;
const C = 2 * Math.PI * R;

/** Donut with a centre total and a legend that carries every value as text. */
export function DonutChart({
  data,
  colors,
  centerValue,
  centerLabel,
  format,
  empty,
  what,
  name,
}: {
  data: Slice[] | null;
  colors: Record<string, string> | string[];
  centerValue: (total: number) => string;
  centerLabel: string;
  format: (v: number) => string;
  empty: string;
  what: string;
  name: string;
}) {
  if (!data) return <Unavailable what={what} />;
  const total = data.reduce((s, x) => s + x.value, 0);
  const arcs = donutArcs(data, C);
  // colour follows the slice's place in the full list, so a slice keeps its colour when others are zero
  const colorOf = new Map(data.map((x, i) => [x.key, Array.isArray(colors) ? colors[i % colors.length] : (colors[x.key] ?? "#D4CDC0")]));
  const shown = data.filter((x) => x.value > 0);
  const centerText = centerValue(total);
  // the hole is about 100px wide: long amounts get a smaller font instead of spilling over the ring
  const centerSize = centerText.length > 11 ? "text-xs" : centerText.length > 8 ? "text-[15px]" : "text-lg";
  return (
    <div data-chart={name} data-total-value={total} className="flex flex-col items-center gap-5">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r={R} fill="none" stroke="#EAE4F8" strokeWidth={STROKE} />
          {arcs.map((a) => (
            <circle key={a.key} cx="60" cy="60" r={R} fill="none" stroke={colorOf.get(a.key)} strokeWidth={STROKE} strokeDasharray={a.dash} strokeDashoffset={a.offset}>
              <title>{`${a.label}: ${format(a.value)} (${Math.round(a.share * 100)}%)`}</title>
            </circle>
          ))}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p data-center className={cn("font-display font-extrabold leading-tight text-ink tabular-nums", centerSize)}>
              {centerText}
            </p>
            <p className="text-[11px] font-medium text-muted">{centerLabel}</p>
          </div>
        </div>
      </div>
      {total === 0 ? (
        <p data-empty className="text-center text-sm text-muted">
          {empty}
        </p>
      ) : (
        <ul className="mx-auto w-full min-w-0 max-w-sm space-y-1.5 text-sm">
          {shown.map((x) => (
            <li key={x.key} data-legend={x.key} data-value={x.value} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf.get(x.key) }} />
                <span className="truncate">{x.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted">
                <span className="font-semibold text-ink">{format(x.value)}</span> · {Math.round((x.value / total) * 100)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
