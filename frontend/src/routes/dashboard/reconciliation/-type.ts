import type { PaymentMethod } from "@/routes/dashboard/checkout/-type";
import type { Product } from "@/routes/dashboard/products/-type";

/** One day's sales. `revenue` is the sum of the payment methods. */
export interface DailySales extends Record<PaymentMethod, number> {
  date: string;
  sales_count: number;
  revenue: number;
}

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
