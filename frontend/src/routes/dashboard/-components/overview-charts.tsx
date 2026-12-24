import { useQuery } from "@tanstack/react-query";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { DailyStockChart } from "@/components/daily-stock-chart";
import { RankingChart } from "@/components/ranking-chart";
import { formatMoney } from "@/lib/utils";
import { dailyStockQueryOptions } from "@/routes/dashboard/inventory/-queries";
import { dailySalesQueryOptions } from "@/routes/dashboard/reconciliation/-queries";
import type { DailySales } from "@/routes/dashboard/reconciliation/-type";

const PAYMENT_METHODS = [
  { id: 1, key: "cash", name: "Cash" },
  { id: 2, key: "card", name: "Card" },
  { id: 3, key: "mobile", name: "Mobile money" },
] as const;

/** Sales and stock over the last 14 days, for owners and managers. */
export function OverviewCharts() {
  const sales = useQuery(dailySalesQueryOptions());
  const stock = useQuery(dailyStockQueryOptions());

  return (
    <div className="space-y-4">
      <DailySalesChart
        days={sales.data}
        error={sales.error}
        onRetry={() => void sales.refetch()}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <DailyStockChart
          days={stock.data}
          error={stock.error}
          onRetry={() => void stock.refetch()}
        />
        {/* When sales can't be loaded, the chart above already says so. */}
        {(sales.data || !sales.error) && <PointOfSaleChart days={sales.data} />}
      </div>
    </div>
  );
}

function PointOfSaleChart({ days }: { days?: DailySales[] }) {
  const count = days?.reduce((sum, { sales_count }) => sum + sales_count, 0);
  return (
    <RankingChart
      title="Point of sale"
      description={
        count
          ? `${count} ${count === 1 ? "sale" : "sales"} by payment method (ETB), last 14 days`
          : "Sales by payment method, last 14 days"
      }
      emptyTitle="No sales in the last 14 days"
      items={
        days &&
        PAYMENT_METHODS.map(({ id, key, name }) => ({
          id,
          name,
          value: days.reduce((sum, day) => sum + day[key], 0),
        }))
      }
      formatValue={(value) => formatMoney(value)}
    />
  );
}
