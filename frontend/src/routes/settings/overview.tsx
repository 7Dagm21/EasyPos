import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Receipt, ShoppingBag, Store, UserCheck, UsersRound } from "lucide-react";
import { useState } from "react";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { ErrorState } from "@/components/error-state";
import { FilterChips } from "@/components/filter-chips";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatMoney } from "@/lib/utils";
import { storesOverviewQueryOptions } from "./-queries";
import type { OverviewDays, StoresOverview } from "./-type";

export const Route = createFileRoute("/settings/overview")({
  component: StoresOverviewPage,
});

const PERIODS: readonly { value: OverviewDays; label: string }[] = [
  { value: 1, label: "Today" },
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
];

function StoresOverviewPage() {
  const [days, setDays] = useState<OverviewDays>(1);
  const {
    data: overview,
    error,
    refetch,
    isPlaceholderData,
  } = useQuery(storesOverviewQueryOptions(days));
  // Today alone is a single point, so the server sends the week.
  const chartDays = overview?.daily_sales.length;
  const inactiveCount = overview && overview.member_count - overview.active_member_count;

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Totals for all the stores you own or manage." />
      {error && !overview ? (
        <ErrorState
          title="Couldn't load your totals"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Workspaces" icon={Store} value={overview?.workspace_count} />
            <StatCard label="Members" icon={UsersRound} value={overview?.member_count} />
            <StatCard
              label="Active members"
              icon={UserCheck}
              value={overview?.active_member_count}
              hint={inactiveCount ? `${inactiveCount} deactivated` : undefined}
            />
          </div>
          <section aria-labelledby="sales-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="sales-heading" className="text-lg font-semibold tracking-tight">
                Sales
              </h2>
              <FilterChips label="Period" options={PERIODS} value={days} onChange={setDays} />
            </div>
            <div
              aria-busy={isPlaceholderData}
              className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
            >
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                  label="Money from sales"
                  icon={Banknote}
                  value={overview && formatMoney(overview.revenue)}
                />
                <StatCard label="Sales made" icon={Receipt} value={overview?.sales_count} />
                <StatCard
                  label="Average sale"
                  icon={ShoppingBag}
                  value={
                    overview &&
                    formatMoney(
                      overview.sales_count ? overview.revenue / overview.sales_count : 0,
                    )
                  }
                />
              </div>
              <DailySalesChart
                days={overview?.daily_sales}
                error={null}
                onRetry={() => void refetch()}
                period={`in the last ${chartDays} days, in all your stores`}
              />
              {overview ? (
                <StoreTotals stores={overview.stores} />
              ) : (
                <Skeleton className="h-40 rounded-2xl" />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function StoreTotals({ stores }: { stores: StoresOverview["stores"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>By store</CardTitle>
        <CardDescription>The store that sold the most comes first.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Store</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Members</TableHead>
              <TableHead className="text-right">Sales</TableHead>
              <TableHead className="text-right">Money</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stores.map((store) => (
              <TableRow key={store.id}>
                <TableCell className="font-medium break-words whitespace-normal">
                  <Link
                    to="/settings/workspaces/$workspaceId"
                    params={{ workspaceId: String(store.id) }}
                    className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {store.name}
                  </Link>
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {store.member_count}
                </TableCell>
                <TableCell className="text-right tabular-nums">{store.sales_count}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatMoney(store.revenue)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
