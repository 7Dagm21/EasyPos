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
  /** The days shown, as they follow an amount. */
  period?: string;
}

/** Money taken each day. */
export function DailySalesChart({
  period = "in the last 14 days",
  ...props
}: DailySalesChartProps) {
  const total = props.days?.reduce((sum, { revenue }) => sum + revenue, 0);
  return (
    <DailyAreaChart
      title="Daily sales"
      description={total ? `${formatMoney(total)} ${period}` : "ETB per day"}
      emptyTitle={`No sales ${period}`}
      errorTitle="Couldn't load daily sales"
      series={SERIES}
      formatValue={(value) => formatMoney(value)}
      {...props}
    />
  );
}
