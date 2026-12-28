import { z } from "zod";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

export const checkoutSearchSchema = z.object({
  /** A product to start the cart with. */
  product: z.number().int().optional().catch(undefined),
});

export const checkoutSchema = z.object({
  customer_name: z.string().trim().max(100, "Use at most 100 characters."),
  payment_method: z.enum(PAYMENT_METHODS.map(({ value }) => value)),
});
