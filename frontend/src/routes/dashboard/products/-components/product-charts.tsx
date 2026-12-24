import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/error-state";
import { RankingChart } from "@/components/ranking-chart";
import { bestSellersQueryOptions } from "@/routes/dashboard/inventory/-queries";
import type { Category } from "../-type";

export function ProductCharts({ categories }: { categories: Category[] }) {
  const { data: sellers, error, refetch } = useQuery(bestSellersQueryOptions());

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {error && !sellers ? (
        <ErrorState
          title="Couldn't load the best sellers"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <RankingChart
          title="Best sellers"
          description="Units sold, last 14 days"
          emptyTitle="No sales in the last 14 days"
          items={sellers?.map((seller) => ({
            id: seller.product_id,
            name: seller.name,
            value: seller.units_sold,
          }))}
          formatValue={(value) => `${value} sold`}
        />
      )}
      <RankingChart
        title="Products by category"
        description="How many products each category has"
        emptyTitle="No products yet"
        items={categories.map(({ id, name, product_count }) => ({
          id,
          name,
          value: product_count,
        }))}
        formatValue={(value) => `${value} ${value === 1 ? "product" : "products"}`}
      />
    </div>
  );
}
