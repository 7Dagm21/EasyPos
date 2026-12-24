import type { z } from "zod";
import type { Product } from "@/routes/dashboard/products/-type";
import type { STOCK_ACTIONS, stockChangeSchema } from "./-schema";

export type StockAction = (typeof STOCK_ACTIONS)[number];
export type StockChangeInput = z.infer<typeof stockChangeSchema>;

export type MovementType = "initial" | "receiving" | "restock" | "correction" | "sale";

export interface StockMovementCreateInput {
  sku: string;
  movement_type: Extract<MovementType, "receiving" | "restock" | "correction">;
  /** Units to add. For receiving and restock. */
  quantity?: number;
  /** Exact count. For corrections. */
  new_stock?: number;
  /** Difference, which can be negative. For corrections. */
  quantity_delta?: number;
  reference: string;
  reason: string;
}

export interface StockMovement {
  id: number;
  sku: string;
  product_name: string;
  movement_type: MovementType;
  quantity_delta: number;
  stock_before: number;
  stock_after: number;
  reason: string;
  reference: string;
  performed_by_username: string | null;
  created_at: string;
}

export interface StockMovementPage {
  count: number;
  results: StockMovement[];
}

export interface StockMovementFilters {
  sku?: string;
  search?: string;
  movementType?: MovementType;
  /** Starts at 1. */
  page: number;
}

/** Units added and removed on one day, "YYYY-MM-DD". */
export interface DailyStock {
  date: string;
  units_in: number;
  units_out: number;
}

export interface BestSeller {
  product_id: number;
  name: string;
  units_sold: number;
}

export interface InventoryAlertsResponse {
  counts: {
    total_active: number;
    in_stock: number;
    low_stock: number;
    sold_out: number;
  };
  sold_out_products: Product[];
  low_stock_products: Product[];
}
