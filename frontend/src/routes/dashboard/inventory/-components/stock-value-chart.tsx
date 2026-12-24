import { RankingChart, type RankingItem } from "@/components/ranking-chart";
import { formatMoney } from "@/lib/utils";
import type { Product } from "@/routes/dashboard/products/-type";

function valueByCategory(products: Product[]): RankingItem[] {
  const totals = new Map<number, RankingItem>();
  for (const { category, unit_price, stock } of products) {
    const total = totals.get(category.id) ?? { id: category.id, name: category.name, value: 0 };
    total.value += unit_price * stock;
    totals.set(category.id, total);
  }
  return [...totals.values()];
}

export function StockValueChart({ products }: { products: Product[] }) {
  const items = valueByCategory(products);
  const total = items.reduce((sum, { value }) => sum + value, 0);
  return (
    <RankingChart
      title="Stock value by category"
      description={`${formatMoney(total)} in total, at selling prices`}
      emptyTitle="Nothing in stock"
      items={items}
      formatValue={(value) => formatMoney(value)}
    />
  );
}
