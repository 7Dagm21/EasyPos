import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SalesTable } from "./-components/sales-table";
import { SummaryCards } from "./-components/summary-cards";
import {
  dailySalesQueryOptions,
  reconciliationSummaryQueryOptions,
  salesQueryOptions,
} from "./-queries";

export const Route = createFileRoute("/dashboard/reconciliation/")({
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient
        .query({ ...reconciliationSummaryQueryOptions(), staleTime: "static" })
        .catch(() => null),
      queryClient.query({ ...salesQueryOptions(), staleTime: "static" }).catch(() => []),
    ]);
  },
  component: ReconciliationPage,
});

function ReconciliationPage() {
  const { data: summary, isPending: summaryPending, error: summaryError } = useQuery(
    reconciliationSummaryQueryOptions(),
  );
  const { data: sales = [], isPending: salesPending, error: salesError } = useQuery(salesQueryOptions());
  const daily = useQuery(dailySalesQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Daily sales" description="Today's totals, stock value, and recent sales." />

      {summaryError && <p className="text-sm text-destructive">{summaryError.message}</p>}

      <SummaryCards summary={summary} isPending={summaryPending} />

      <DailySalesChart
        days={daily.data}
        error={daily.error}
        onRetry={() => void daily.refetch()}
      />

      <Card>
        <CardHeader>
          <CardTitle>Recent Sales Receipts</CardTitle>
          <CardDescription>Latest persisted checkout transactions ordered newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {salesError && <p className="mb-3 text-sm text-destructive">{salesError.message}</p>}
          {salesPending ? (
            <p className="text-sm text-muted-foreground">Loading receipts...</p>
          ) : sales.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No sales recorded yet. Complete a transaction in Checkout to generate a receipt.
            </p>
          ) : (
            <SalesTable sales={sales} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
