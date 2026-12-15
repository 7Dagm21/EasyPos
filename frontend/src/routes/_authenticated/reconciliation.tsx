import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { reconciliationSummaryQueryOptions, salesQueryOptions } from "@/api/client";
import { Badge } from "@/components/ui/badge";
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

export const Route = createFileRoute("/_authenticated/reconciliation")({
  loader: async ({ context: { queryClient } }) => {
    await Promise.all([
      queryClient.ensureQueryData(reconciliationSummaryQueryOptions()).catch(() => null),
      queryClient.ensureQueryData(salesQueryOptions()).catch(() => []),
    ]);
  },
  component: ReconciliationPage,
});

function ReconciliationPage() {
  const { data: summary, isPending: summaryPending, error: summaryError } = useQuery(
    reconciliationSummaryQueryOptions(),
  );
  const { data: sales = [], isPending: salesPending, error: salesError } = useQuery(salesQueryOptions());

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Daily Reconciliation &amp; Sales Log</h1>
        <p className="text-sm text-muted-foreground">
          End-of-day sales totals, stock valuation, and persisted POS receipts.
        </p>
      </div>

      {summaryError && <p className="text-sm text-destructive">{summaryError.message}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Business Date</CardDescription>
            <CardTitle className="text-xl">{summaryPending ? "..." : summary?.date ?? "—"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary ? `${summary.today_sales_count} receipt(s) recorded` : "Reconciliation window"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Revenue</CardDescription>
            <CardTitle className="text-xl">
              {summaryPending ? "..." : summary ? formatMoney(summary.today_revenue, summary.currency) : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Gross persisted POS sales</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Stock On-Hand Value</CardDescription>
            <CardTitle className="text-xl">
              {summaryPending
                ? "..."
                : summary
                  ? formatMoney(summary.inventory_value, summary.currency)
                  : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {summary ? `${summary.total_units} units across ${summary.sku_count} active SKUs` : "Valuation"}
          </CardContent>
        </Card>
      </div>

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
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt #</TableHead>
                  <TableHead>Cashier</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono text-xs">{sale.receipt_number}</TableCell>
                    <TableCell>{sale.cashier_username}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase">
                        {sale.payment_method}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {sale.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(sale.total, sale.currency)}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {new Date(sale.created_at).toLocaleString()}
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
