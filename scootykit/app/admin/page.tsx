import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/admin/dashboard/dashboard";
import { DashboardSkeleton } from "@/components/admin/dashboard/skeleton";
import { parseDashboardRange } from "@/lib/commerce/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

// The admin layout checks the session (requireAdmin) and RLS checks it again for every query.
export default async function AdminDashboard({ searchParams }: PageProps<"/admin">) {
  const range = parseDashboardRange(await searchParams);
  return (
    <Suspense key={`${range.from}:${range.to}`} fallback={<DashboardSkeleton />}>
      <Dashboard range={range} />
    </Suspense>
  );
}
