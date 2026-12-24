import { DailyAreaChart } from "@/components/daily-area-chart";
import { formatMoney } from "@/lib/utils";

const SERIES = {
  revenue: { label: "Sales", color: "var(--chart-1)" },
};

interface DailySalesChartProps {
  /** Leave undefined while loading. */
  days?: { date: string; revenue: number }[];
  error: Error | null;
  onRetry: () => void;
}

/** Money taken each day. */
export function DailySalesChart(props: DailySalesChartProps) {
  const total = props.days?.reduce((sum, { revenue }) => sum + revenue, 0);
  return (
    <DailyAreaChart
      title="Daily sales"
      description={
        total ? `${formatMoney(total)} in the last 14 days` : "ETB per day, last 14 days"
      }
      emptyTitle="No sales in the last 14 days"
      errorTitle="Couldn't load daily sales"
      series={SERIES}
      formatValue={(value) => formatMoney(value)}
      {...props}
    />
  );
}
