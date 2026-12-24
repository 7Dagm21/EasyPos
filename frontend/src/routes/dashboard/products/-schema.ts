import { z } from "zod";
import { unitsField } from "@/lib/number-field";

export const productSearchSchema = z.object({
  /** Category slug. */
  category: z.string().min(1).optional().catch(undefined),
});

export const categorySearchSchema = z.object({
  /** ID of a category that was just added or changed, to confirm it on the list. */
  saved: z.number().optional().catch(undefined),
});

const descriptionField = (max: number) =>
  z.string().trim().max(max, `Use at most ${max} characters.`);

/** SKU and stock are sent only for a new product; later stock changes go through inventory. */
export const productSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name.").max(255, "Use at most 255 characters."),
  description: descriptionField(1000),
  sku: z
    .string()
    .trim()
    .min(1, "Enter a SKU.")
    .max(32, "Use at most 32 characters.")
    .regex(/^[^/]*$/, "A SKU can't contain a slash.")
    .toUpperCase(),
  barcode: z.string().trim().max(64, "Use at most 64 characters."),
  category_id: z.string().min(1, "Choose a category.").pipe(z.coerce.number<string>()),
  unit_price: z
    .string()
    .trim()
    .min(1, "Enter a price.")
    .pipe(
      z.coerce
        .number<string>("Enter a price.")
        .min(0.01, "The price must be at least 0.01.")
        .max(99_999_999, "This price is too high."),
    ),
  stock: unitsField("Enter the opening stock, or 0."),
  low_stock_threshold: unitsField("Enter a number, or 0 to warn only when sold out."),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a category name.").max(100, "Use at most 100 characters."),
  description: descriptionField(255),
});
