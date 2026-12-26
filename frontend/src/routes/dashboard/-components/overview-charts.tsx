import { useQuery } from "@tanstack/react-query";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { DailyStockChart } from "@/components/daily-stock-chart";
import { PaymentMethodChart } from "@/components/payment-method-chart";
import { dailyStockQueryOptions } from "@/routes/dashboard/inventory/-queries";
import { dailySalesQueryOptions } from "@/routes/dashboard/reports/-queries";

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
        {(sales.data || !sales.error) && <PaymentMethodChart days={sales.data} />}
      </div>
    </div>
  );
}
