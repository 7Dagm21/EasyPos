import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Package, ShoppingCart, TrendingUp } from "lucide-react";
import { healthQueryOptions, reconciliationSummaryQueryOptions } from "@/api/client";
import { StockStatusBadge } from "@/components/inventory/StockStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/")({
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
  const { data: health, isPending: healthPending, error: healthError } = useQuery(healthQueryOptions());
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Today&apos;s Revenue</span>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl">
              {summaryPending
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
              {summaryPending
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
              {summaryPending ? "..." : summary ? summary.low_stock_products.length : "—"}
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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">In Stock</TableHead>
                  <TableHead className="text-right">Threshold</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.low_stock_products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell>{product.category.name}</TableCell>
                    <TableCell className="text-right">
                      <StockStatusBadge
                        status={product.stock_status}
                        stock={product.stock}
                        showQuantity
                      />
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {product.low_stock_threshold}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
