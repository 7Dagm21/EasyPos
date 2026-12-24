import type { z } from "zod";
import type { StockStatus } from "@/lib/stock-status";
import type {
  categorySchema,
  productCreateSchema,
  productSearchSchema,
  productUpdateSchema,
} from "./-schema";

export type ProductSearch = z.infer<typeof productSearchSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;

export interface CategorySummary {
  id: number;
  name: string;
  slug: string;
}

export interface Category extends CategorySummary {
  description: string;
  is_active: boolean;
  product_count: number;
  low_stock_count: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  sku: string;
  barcode: string;
  name: string;
  category: CategorySummary;
  unit_price: number;
  stock: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  stock_status_label: string;
  is_active: boolean;
  updated_at: string;
}

export interface ProductFilters {
  search?: string;
  category?: string;
  stockStatus?: StockStatus;
  includeInactive?: boolean;
}
