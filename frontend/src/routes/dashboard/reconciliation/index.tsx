import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { SummaryCards } from "./-components/summary-cards";
import { dailySalesQueryOptions, reconciliationSummaryQueryOptions } from "./-queries";

export const Route = createFileRoute("/dashboard/reconciliation/")({
  loader: async ({ context: { queryClient } }) => {
    await queryClient
      .query({ ...reconciliationSummaryQueryOptions(), staleTime: "static" })
      .catch(() => null);
  },
  component: ReconciliationPage,
});

function ReconciliationPage() {
  const { data: summary, isPending: summaryPending, error: summaryError } = useQuery(
    reconciliationSummaryQueryOptions(),
  );
  const daily = useQuery(dailySalesQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Daily sales" description="Today's totals and stock value.">
        <Button variant="outline" asChild>
          <Link to="/dashboard/receipts">View receipts</Link>
        </Button>
      </PageHeader>

      {summaryError && <p className="text-sm text-destructive">{summaryError.message}</p>}

      <SummaryCards summary={summary} isPending={summaryPending} />

      <DailySalesChart
        days={daily.data}
        error={daily.error}
        onRetry={() => void daily.refetch()}
      />
    </div>
  );
}
