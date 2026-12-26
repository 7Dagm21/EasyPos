import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PackageCheck, ShoppingCart } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { inventoryAlertsQueryOptions } from "@/routes/dashboard/inventory/-queries";
import { reconciliationSummaryQueryOptions } from "@/routes/dashboard/reports/-queries";
import { LowStockTable } from "./-components/low-stock-table";
import { MetricCards } from "./-components/metric-cards";
import { OverviewCharts } from "./-components/overview-charts";
import { RecentSales } from "./-components/recent-sales";
import { ShiftStatus } from "./-components/shift-status";

export const Route = createFileRoute("/dashboard/")({
  component: OverviewPage,
});

function OverviewPage() {
  const { user } = useAuth();
  const isManager = canManageStore(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description={
          isManager ? "How your store is doing today." : "Start a sale or check what is running low."
        }
      >
        <Button size="lg" asChild>
          <Link to="/dashboard/checkout">
            <ShoppingCart />
            New sale
          </Link>
        </Button>
      </PageHeader>

      <ShiftStatus />
      {/* Sales totals are for owners and managers; the API rejects cashiers. */}
      {isManager && (
        <>
          <SalesSummary />
          <OverviewCharts />
        </>
      )}
      <RecentSales />
      <RestockCard />
    </div>
  );
}

function SalesSummary() {
  const { data: summary, error, refetch } = useQuery(reconciliationSummaryQueryOptions());
  if (error && !summary) {
    return (
      <ErrorState
        title="Couldn't load today's sales"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  return <MetricCards summary={summary} />;
}

function RestockCard() {
  const { data: alerts, error, refetch } = useQuery(inventoryAlertsQueryOptions());
  if (error && !alerts) {
    return (
      <ErrorState
        title="Couldn't load stock levels"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  const products = alerts && [...alerts.sold_out_products, ...alerts.low_stock_products];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Needs restocking</CardTitle>
        <CardDescription>Products that are sold out or running low.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/inventory">View inventory</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {!products ? (
          <div className="space-y-2">
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
            <Skeleton className="h-9" />
          </div>
        ) : products.length === 0 ? (
          <EmptyState icon={PackageCheck} title="Nothing needs restocking" />
        ) : (
          <LowStockTable products={products} />
        )}
      </CardContent>
    </Card>
  );
}
