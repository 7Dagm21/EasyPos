import type { z } from "zod";
import type { Product } from "@/routes/dashboard/products/-type";
import type {
  inventorySearchSchema,
  MOVEMENT_TYPES,
  stockCountSchema,
  stockDeltaSchema,
  stockIncreaseSchema,
} from "./-schema";

export type InventorySearch = z.infer<typeof inventorySearchSchema>;
export type InventoryTab = NonNullable<InventorySearch["tab"]>;

export type MovementType = (typeof MOVEMENT_TYPES)[number];
/** Movement types staff can record by hand. */
export type AdjustmentType = Extract<MovementType, "receiving" | "restock" | "correction">;

export type StockMovementCreateInput =
  | z.infer<typeof stockIncreaseSchema>
  | z.infer<typeof stockCountSchema>
  | z.infer<typeof stockDeltaSchema>;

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

export interface StockMovementFilters {
  sku?: string;
  movementType?: MovementType;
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
