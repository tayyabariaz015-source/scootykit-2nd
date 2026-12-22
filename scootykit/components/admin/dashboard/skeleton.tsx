/** Placeholder with the dashboard's shape while its data loads. */
export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" data-skeleton>
      <div className="mb-4 flex justify-end gap-2">
        <div className="skeleton h-9 w-32 rounded-full" />
        <div className="skeleton h-9 w-28 rounded-xl" />
        <div className="skeleton h-9 w-32 rounded-xl" />
      </div>
      <div className="rounded-3xl bg-purple-950 p-5 sm:p-7">
        <div className="h-4 w-24 rounded bg-white/15" />
        <div className="mt-3 h-10 w-48 rounded-lg bg-white/15" />
        <div className="mt-2 h-4 w-56 rounded bg-white/10" />
        <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_auto_1fr] xl:items-center">
          <div className="h-56 rounded-2xl bg-white/[0.06]" />
          <div className="mx-auto h-24 w-24 rounded-full bg-white/10" />
          <div className="h-56 rounded-2xl bg-white/[0.06]" />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 min-[768px]:grid-cols-3 min-[1280px]:grid-cols-4 min-[1400px]:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="skeleton h-32 rounded-2xl" />
        ))}
      </div>
      {[0, 1].map((row) => (
        <div key={row} className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`skeleton h-72 rounded-2xl ${i === 2 ? "md:col-span-2 xl:col-span-1" : ""}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
