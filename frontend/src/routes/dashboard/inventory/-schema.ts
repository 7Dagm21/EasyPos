import { z } from "zod";
import { STOCK_STATUSES } from "@/lib/stock-status";

export const MOVEMENT_TYPES = ["initial", "receiving", "restock", "correction", "sale"] as const;

export const inventorySearchSchema = z.object({
  search: z.string().min(1).optional().catch(undefined),
  status: z.enum(STOCK_STATUSES).optional().catch(undefined),
  tab: z.enum(["stock", "history"]).optional().catch(undefined),
  /** History tab filters. */
  sku: z.string().min(1).toUpperCase().optional().catch(undefined),
  moveType: z.enum(MOVEMENT_TYPES).optional().catch(undefined),
});

const movementBaseSchema = z.object({
  sku: z.string().min(1, "Select a product first."),
  reference: z.string().trim().max(64, "Reference must be 64 characters or fewer."),
  reason: z.string().trim().max(255, "Reason must be 255 characters or fewer."),
});

/** Delivery or shelf restock: adds units. */
export const stockIncreaseSchema = movementBaseSchema.extend({
  movement_type: z.enum(["receiving", "restock"]),
  quantity: z.coerce
    .number("Enter a valid quantity.")
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1."),
});

const correctionBaseSchema = movementBaseSchema.extend({
  movement_type: z.literal("correction"),
  reason: movementBaseSchema.shape.reason.min(1, "Enter a reason for the correction."),
});

/** Correction to an exact physical count. */
export const stockCountSchema = correctionBaseSchema.extend({
  new_stock: z.coerce
    .number("Enter a valid count.")
    .int("Count must be a whole number.")
    .min(0, "Count cannot be negative."),
});

/** Correction by a positive or negative difference. */
export const stockDeltaSchema = correctionBaseSchema.extend({
  quantity_delta: z.coerce
    .number("Enter a valid difference.")
    .int("Difference must be a whole number.")
    .refine((value) => value !== 0, "Difference cannot be zero."),
});
