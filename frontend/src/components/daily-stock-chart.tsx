import { DailyAreaChart } from "@/components/daily-area-chart";

const SERIES = {
  units_in: { label: "Added", color: "var(--chart-1)" },
  units_out: { label: "Sold or removed", color: "var(--chart-2)" },
};

interface DailyStockChartProps {
  /** Leave undefined while loading. */
  days?: { date: string; units_in: number; units_out: number }[];
  error: Error | null;
  onRetry: () => void;
}

/** Units going in and out each day, for the store or one product. */
export function DailyStockChart(props: DailyStockChartProps) {
  return (
    <DailyAreaChart
      title="Stock in and out"
      description="Units per day, last 14 days"
      emptyTitle="No stock changes in the last 14 days"
      errorTitle="Couldn't load stock changes"
      series={SERIES}
      {...props}
    />
  );
}
