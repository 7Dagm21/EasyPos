import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { healthQueryOptions } from "@/lib/health";
import { reconciliationSummaryQueryOptions } from "@/routes/reconciliation/-queries";
import { LowStockTable } from "./-dashboard/low-stock-table";
import { MetricCards } from "./-dashboard/metric-cards";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.query({ ...healthQueryOptions(), staleTime: "static" }).catch(() => null),
      queryClient
        .query({ ...reconciliationSummaryQueryOptions(), staleTime: "static" })
        .catch(() => null),
    ]);
  },
  component: DashboardPage,
});

function DashboardPage() {
  const {
    data: summary,
    isPending: summaryPending,
    error: summaryError,
  } = useQuery(reconciliationSummaryQueryOptions());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">POS Operations Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Live database metrics from Django REST Framework and atomic inventory tracking.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/inventory">Manage Inventory</Link>
          </Button>
          <Button asChild>
            <Link to="/checkout">
              <ShoppingCart className="mr-1.5 h-4 w-4" />
              Open Checkout
            </Link>
          </Button>
        </div>
      </div>

      {summaryError && (
        <Card className="border-destructive">
          <CardContent className="pt-6 text-sm text-destructive">
            Failed to load live metrics: {summaryError.message}
          </CardContent>
        </Card>
      )}

      <MetricCards summary={summary} isPending={summaryPending} />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Low-Stock Attention Needed</CardTitle>
            <CardDescription>Active SKUs whose remaining units have reached their alert threshold.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/inventory">Restock Items</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {summaryPending ? (
            <p className="text-sm text-muted-foreground">Loading inventory alerts...</p>
          ) : !summary || summary.low_stock_products.length === 0 ? (
            <p className="text-sm text-muted-foreground">All active products are above threshold.</p>
          ) : (
            <LowStockTable products={summary.low_stock_products} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
