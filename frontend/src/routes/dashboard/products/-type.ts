import type { z } from "zod";
import type { StoredImage } from "@/lib/images";
import type { StockStatus } from "@/lib/stock-status";
import type { categorySchema, productSchema, productSearchSchema } from "./-schema";

export type ProductSearch = z.infer<typeof productSearchSchema>;
/** Uploaded pictures by ID. Leave one out to keep what is saved. */
interface ProductImagesInput {
  /** Null to remove the cover. */
  cover_image_id?: number | null;
  image_ids?: number[];
}
export type ProductCreateInput = z.infer<typeof productSchema> & ProductImagesInput;
export type ProductUpdateInput = Partial<Omit<ProductCreateInput, "sku" | "stock">> & {
  is_active?: boolean;
};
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
  description: string;
  cover_image: StoredImage | null;
  /** Up to 4 more pictures, without the cover. */
  images: StoredImage[];
  category: CategorySummary;
  unit_price: number;
  stock: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  is_active: boolean;
  updated_at: string;
}

export interface ProductFilters {
  search?: string;
  category?: string;
  includeInactive?: boolean;
}
