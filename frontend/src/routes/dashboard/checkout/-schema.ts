import { z } from "zod";

export const PAYMENT_METHOD_VALUES = ["cash", "card", "mobile"] as const;

export const checkoutSchema = z.object({
  items: z
    .array(z.object({ sku: z.string().min(1), quantity: z.number().int().min(1) }))
    .min(1, "Add at least one item to the cart."),
  payment_method: z.enum(PAYMENT_METHOD_VALUES),
});
