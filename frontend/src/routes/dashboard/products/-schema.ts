import { z } from "zod";

export const productSearchSchema = z.object({
  search: z.string().min(1).optional().catch(undefined),
  /** Category slug. */
  category: z.string().min(1).optional().catch(undefined),
  archived: z.boolean().optional().catch(undefined),
});

/** Catalog fields that stay editable after creation. Form values arrive as strings. */
export const productUpdateSchema = z.object({
  barcode: z.string().trim().max(64, "Barcode must be 64 characters or fewer."),
  name: z.string().trim().min(1, "Enter a product name.").max(255, "Product name is too long."),
  category_id: z.coerce.number().int().positive("Select a category."),
  unit_price: z.coerce.number("Enter a valid price.").min(0.01, "Price must be at least 0.01."),
  low_stock_threshold: z.coerce
    .number("Enter a valid threshold.")
    .int("Threshold must be a whole number.")
    .min(0, "Threshold cannot be negative."),
  is_active: z.boolean(),
});

/** SKU and opening stock are set once; later stock changes go through inventory. */
export const productCreateSchema = productUpdateSchema.extend({
  sku: z
    .string()
    .trim()
    .min(1, "Enter a SKU.")
    .max(32, "SKU must be 32 characters or fewer.")
    .toUpperCase(),
  stock: z.coerce
    .number("Enter a valid stock quantity.")
    .int("Stock must be a whole number.")
    .min(0, "Stock cannot be negative."),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a category name.")
    .max(100, "Category name must be 100 characters or fewer."),
  description: z.string().trim().max(255, "Description must be 255 characters or fewer."),
});
