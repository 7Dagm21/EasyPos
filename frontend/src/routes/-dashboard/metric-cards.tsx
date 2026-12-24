import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Package, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { healthQueryOptions } from "@/lib/health";
import { formatMoney } from "@/lib/utils";
import type { ReconciliationSummary } from "@/routes/reconciliation/-type";

interface MetricCardsProps {
  summary?: ReconciliationSummary;
  isPending: boolean;
}

export function MetricCards({ summary, isPending }: MetricCardsProps) {
  const { data: health, isPending: healthPending, error: healthError } = useQuery(healthQueryOptions());

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between">
            <span>Today&apos;s Revenue</span>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardDescription>
          <CardTitle className="text-2xl">
            {isPending
              ? "..."
              : summary
                ? formatMoney(summary.today_revenue, summary.currency)
                : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {summary ? `${summary.today_sales_count} completed sale(s) on ${summary.date}` : "Waiting for summary"}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between">
            <span>Inventory Valuation</span>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardDescription>
          <CardTitle className="text-2xl">
            {isPending
              ? "..."
              : summary
                ? formatMoney(summary.inventory_value, summary.currency)
                : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {summary ? `${summary.total_units} total units across ${summary.sku_count} SKUs` : "Waiting for summary"}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription className="flex items-center justify-between">
            <span>Low-Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardDescription>
          <CardTitle className="text-2xl">
            {isPending ? "..." : summary ? summary.low_stock_products.length : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Items at or below reorder threshold
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Backend Service</CardDescription>
          <CardTitle className="text-lg">
            {healthError ? (
              <Badge variant="destructive">Offline</Badge>
            ) : healthPending ? (
              <Badge variant="secondary">Checking...</Badge>
            ) : (
              <Badge>{health.status.toUpperCase()}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {health ? `${health.service} (/api/health/)` : "Connectivity status"}
        </CardContent>
      </Card>
    </div>
  );
}
