import { ChartArea } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";

function formatDay(date: string): string {
  // Without a time, "2026-12-25" is read as UTC and can show the day before.
  return new Date(`${date}T00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface DailyAreaChartProps<Key extends string> {
  title: string;
  description: string;
  emptyTitle: string;
  errorTitle: string;
  /** The areas to draw, named after their fields in `days`. */
  series: Record<Key, { label: string; color: string }>;
  /** Leave undefined while loading. Dates are "YYYY-MM-DD". */
  days?: ({ date: string } & Record<NoInfer<Key>, number>)[];
  error: Error | null;
  onRetry: () => void;
  /** The full value, shown on hover. */
  formatValue?: (value: number) => string;
}

/** Amounts per day as filled lines, such as units or money. */
export function DailyAreaChart<Key extends string>({
  title,
  description,
  emptyTitle,
  errorTitle,
  series,
  days,
  error,
  onRetry,
  formatValue = (value) => value.toLocaleString("en-US"),
}: DailyAreaChartProps<Key>) {
  if (error && !days) {
    return <ErrorState title={errorTitle} message={error.message} onRetry={onRetry} />;
  }
  const keys = Object.keys(series) as Key[];
  const isEmpty = days?.every((day) => keys.every((key) => day[key] === 0));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {!days ? (
          <Skeleton className="h-56" />
        ) : isEmpty ? (
          <EmptyState icon={ChartArea} title={emptyTitle} />
        ) : (
          <ChartContainer config={series} className="aspect-auto h-56 w-full">
            <AreaChart accessibilityLayer data={days} margin={{ top: 4, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatDay}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                width="auto"
                allowDecimals={false}
                tickCount={4}
                tickFormatter={(value: number) => value.toLocaleString("en-US")}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    className="min-w-44"
                    labelFormatter={(label) => formatDay(String(label))}
                    formatter={(value, name) => (
                      <>
                        <span
                          className="size-2.5 shrink-0 rounded-[2px]"
                          style={{ background: `var(--color-${name})` }}
                        />
                        <span className="text-muted-foreground">{series[name as Key].label}</span>
                        <span className="ml-auto font-medium tabular-nums">
                          {formatValue(Number(value))}
                        </span>
                      </>
                    )}
                  />
                }
              />
              {keys.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
              {keys.map((key) => (
                <Area
                  key={key}
                  dataKey={key}
                  type="monotone"
                  stroke={`var(--color-${key})`}
                  strokeWidth={2}
                  fill={`var(--color-${key})`}
                  fillOpacity={0.15}
                />
              ))}
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
