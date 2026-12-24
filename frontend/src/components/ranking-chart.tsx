import { ChartColumn } from "lucide-react";
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";

const CONFIG = {
  value: { color: "var(--chart-1)" },
} satisfies ChartConfig;

const MAX_BARS = 6;
const MAX_NAME_LENGTH = 22;

export interface RankingItem {
  id: number;
  name: string;
  value: number;
}

interface Bars {
  /** Names can repeat, so bars are told apart by this. */
  key: string;
  name: string;
  value: number;
}

/** Highest first, without zeros. The smallest are combined when there are too many. */
function toBars(items: RankingItem[]): Bars[] {
  const sorted = items
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .map(({ id, name, value }) => ({ key: String(id), name, value }));
  if (sorted.length <= MAX_BARS) {
    return sorted;
  }
  const rest = sorted.slice(MAX_BARS - 1);
  return [
    ...sorted.slice(0, MAX_BARS - 1),
    {
      key: "rest",
      name: `${rest.length} others`,
      value: rest.reduce((sum, { value }) => sum + value, 0),
    },
  ];
}

function shorten(name = ""): string {
  return name.length > MAX_NAME_LENGTH ? `${name.slice(0, MAX_NAME_LENGTH - 1)}…` : name;
}

interface RankingChartProps {
  title: string;
  description: string;
  emptyTitle: string;
  /** Leave undefined while loading. */
  items?: RankingItem[];
  /** The full value, shown on hover. */
  formatValue: (value: number) => string;
}

/** Horizontal bars that compare amounts, such as stock value by category. */
export function RankingChart({
  title,
  description,
  emptyTitle,
  items,
  formatValue,
}: RankingChartProps) {
  const bars = items && toBars(items);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {!bars ? (
          <Skeleton className="h-56" />
        ) : bars.length === 0 ? (
          <EmptyState icon={ChartColumn} title={emptyTitle} />
        ) : (
          <ChartContainer config={CONFIG} className="aspect-auto h-56 w-full">
            <BarChart accessibilityLayer data={bars} layout="vertical" margin={{ right: 56 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="key"
                width="auto"
                tickLine={false}
                axisLine={false}
                tickFormatter={(key: string) => shorten(bars.find((bar) => bar.key === key)?.name)}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => (payload[0]?.payload as Bars | undefined)?.name}
                    formatter={(value) => (
                      <span className="tabular-nums">{formatValue(Number(value))}</span>
                    )}
                  />
                }
              />
              <Bar dataKey="value" fill="var(--color-value)" radius={[0, 4, 4, 0]} maxBarSize={20}>
                <LabelList
                  dataKey="value"
                  position="right"
                  className="fill-foreground"
                  formatter={(value) => Math.round(Number(value)).toLocaleString("en-US")}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
