import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { ReconciliationSummary } from "../-type";

interface SummaryCardsProps {
  summary?: ReconciliationSummary;
  isPending: boolean;
}

export function SummaryCards({ summary, isPending }: SummaryCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Business Date</CardDescription>
          <CardTitle className="text-xl">{isPending ? "..." : summary?.date ?? "—"}</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          {summary ? `${summary.today_sales_count} receipt(s) recorded` : "Reconciliation window"}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Today&apos;s Revenue</CardDescription>
          <CardTitle className="text-xl">
            {isPending ? "..." : summary ? formatMoney(summary.today_revenue, summary.currency) : "—"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">Gross persisted POS sales</CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>Stock On-Hand Value</CardDescription>
          <CardTitle className="text-xl">
            {isPending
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
  );
}
