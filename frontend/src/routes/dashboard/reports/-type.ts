import type { z } from "zod";
import type { PaymentMethod } from "@/lib/payment-methods";
import type { Product } from "@/routes/dashboard/products/-type";
import type { reportSearchSchema } from "./-schema";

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

export type ReportSearch = z.infer<typeof reportSearchSchema>;

/** The first and last day of a report, both included. */
export type ReportRange = Required<ReportSearch>;

export interface ReportBestSeller {
  product_id: number;
  name: string;
  units_sold: number;
  revenue: number;
}

export interface SalesReport {
  date_from: string;
  date_to: string;
  sales_count: number;
  revenue: number;
  average_sale: number;
  /** Every day in the range, also those without sales. */
  days: DailySales[];
  /** Highest revenue first. */
  best_sellers: ReportBestSeller[];
}
