import Link from "next/link";
import { ExternalLink, Plus } from "lucide-react";
import { LogoMark } from "@/components/ui/logo";
import { buttonClasses } from "@/components/ui/button";
import { longToday, rangeLabel, TOP_PRODUCT_DAYS, TREND_DAYS, type DashboardRange } from "@/lib/commerce/dashboard";
import type { DashboardData } from "@/lib/data/admin-dashboard";
import { cn } from "@/lib/utils";
import { TopProductsChart, TrendChart } from "./charts";

export function DashboardTopBar({ orderingEnabled }: { orderingEnabled: boolean }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
      <Link
        href="/admin/settings"
        data-ordering={orderingEnabled ? "on" : "off"}
        title="Online ordering is switched in Settings"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-bold ring-1 ring-inset",
          orderingEnabled ? "bg-lime-400 text-ink ring-lime-500/50" : "bg-card text-ink ring-line-strong",
        )}
      >
        <span className={cn("h-2 w-2 rounded-full", orderingEnabled ? "bg-ink" : "bg-red-500")} aria-hidden="true" />
        Ordering {orderingEnabled ? "ON" : "OFF"}
      </Link>
      <a href="/" target="_blank" rel="noopener" className={buttonClasses("outline", "sm")}>
        View store <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
      <Link href="/admin/products/new" className={buttonClasses("primary", "sm")}>
        <Plus className="h-4 w-4" aria-hidden="true" /> New product
      </Link>
    </div>
  );
}

function RangePicker({ range }: { range: DashboardRange }) {
  const input =
    "block h-10 w-full min-w-0 rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-white [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-lime-400 sm:w-40";
  return (
    <form action="/admin" method="get" className="grid w-full grid-cols-2 items-end gap-2 sm:flex sm:w-auto sm:flex-wrap" aria-label="Date range for the charts below">
      <label className="block min-w-0 text-xs font-semibold text-purple-100">
        From
        <input type="date" name="from" defaultValue={range.from} max={range.today} required className={cn(input, "mt-1")} />
      </label>
      <label className="block min-w-0 text-xs font-semibold text-purple-100">
        To
        <input type="date" name="to" defaultValue={range.to} max={range.today} required className={cn(input, "mt-1")} />
      </label>
      <button
        type="submit"
        className={cn(
          "h-10 rounded-xl bg-lime-400 px-4 text-sm font-bold text-ink transition-colors hover:bg-lime-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-400",
          !range.custom && "col-span-2",
        )}
      >
        Apply
      </button>
      {range.custom && (
        <Link href="/admin" className="grid h-10 place-items-center rounded-xl px-3 text-sm font-semibold text-purple-100 ring-1 ring-inset ring-white/20 hover:bg-white/10">
          Reset
        </Link>
      )}
    </form>
  );
}

export function DashboardHero({ data, now }: { data: DashboardData; now: Date }) {
  const { range } = data;
  const trendLabel = range.custom ? rangeLabel(range.from, range.to) : `Last ${TREND_DAYS} days`;
  const topLabel = range.custom ? rangeLabel(range.from, range.to) : `Last ${TOP_PRODUCT_DAYS} days`;
  return (
    <section data-section="hero" aria-labelledby="dashboard-title" className="overflow-hidden rounded-3xl bg-purple-950 p-4 text-white shadow-[var(--shadow-lift)] sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-400">Dashboard</p>
          <h1 id="dashboard-title" className="mt-1 text-4xl font-extrabold text-white sm:text-5xl">
            Scooty<span className="text-lime-400">Kit</span>
          </h1>
          <p className="mt-1 text-sm text-purple-100">{longToday(now)}</p>
        </div>
        <RangePicker range={range} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:items-center">
        <div className="min-w-0 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="text-base font-extrabold text-white">Sales vs orders</h2>
            <p data-label="trend" className="text-xs text-purple-200">
              {trendLabel}
            </p>
          </div>
          <TrendChart data={data.trend} />
        </div>

        <div className="flex justify-center" aria-hidden="true">
          <span className="grid h-20 w-20 place-items-center rounded-full bg-card shadow-[0_0_0_6px_rgb(208_255_0/0.25)] md:h-24 md:w-24 xl:h-28 xl:w-28">
            <LogoMark className="h-14 w-14 rounded-2xl md:h-16 md:w-16 xl:h-20 xl:w-20" />
          </span>
        </div>

        <div className="min-w-0 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-inset ring-white/10 sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 className="text-base font-extrabold text-white">Top products by sales</h2>
            <p data-label="top" className="text-xs text-purple-200">
              {topLabel}
            </p>
          </div>
          <TopProductsChart data={data.topProducts} />
        </div>
      </div>
    </section>
  );
}
