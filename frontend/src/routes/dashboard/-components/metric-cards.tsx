import { AlertTriangle, Banknote, Receipt, ShoppingBag } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { formatMoney } from "@/lib/utils";
import type { ReconciliationSummary } from "@/routes/dashboard/reconciliation/-type";

export function MetricCards({ summary }: { summary?: ReconciliationSummary }) {
  const averageSale = summary?.today_sales_count
    ? summary.today_revenue / summary.today_sales_count
    : 0;
  const lowStockCount = summary?.low_stock_products.length;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Today's sales"
        icon={Banknote}
        value={summary && formatMoney(summary.today_revenue, summary.currency)}
      />
      <StatCard label="Transactions today" icon={Receipt} value={summary?.today_sales_count} />
      <StatCard
        label="Average sale today"
        icon={ShoppingBag}
        value={summary && formatMoney(averageSale, summary.currency)}
      />
      <StatCard
        label="Need restocking"
        icon={AlertTriangle}
        tone={lowStockCount ? "warning" : "default"}
        value={lowStockCount}
      />
    </div>
  );
}
