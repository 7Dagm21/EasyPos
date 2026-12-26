import { RankingChart } from "@/components/ranking-chart";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/payment-methods";
import { formatMoney } from "@/lib/utils";

interface PaymentMethodChartProps {
  /** Leave undefined while loading. */
  days?: ({ sales_count: number } & Record<PaymentMethod, number>)[];
  /** The days shown, as they follow an amount. */
  period?: string;
}

/** Money taken with each payment method. */
export function PaymentMethodChart({
  days,
  period = "in the last 14 days",
}: PaymentMethodChartProps) {
  const count = days?.reduce((sum, { sales_count }) => sum + sales_count, 0);
  return (
    <RankingChart
      title="Payment methods"
      description={count ? `${count} ${count === 1 ? "sale" : "sales"} ${period}, in ETB` : "In ETB"}
      emptyTitle={`No sales ${period}`}
      items={
        days &&
        PAYMENT_METHODS.map(({ value: method, label }, id) => ({
          id,
          name: label,
          value: days.reduce((sum, day) => sum + day[method], 0),
        }))
      }
      formatValue={(value) => formatMoney(value)}
    />
  );
}
