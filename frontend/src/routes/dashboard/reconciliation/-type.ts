import type { Product } from "@/routes/dashboard/products/-type";

export interface ReconciliationSummary {
  date: string;
  sku_count: number;
  total_units: number;
  inventory_value: number;
  today_sales_count: number;
  today_revenue: number;
  low_stock_products: Product[];
  currency: string;
}
