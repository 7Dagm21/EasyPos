import type { z } from "zod";
import type { Product } from "@/routes/dashboard/products/-type";
import type { checkoutSchema } from "./-schema";

export type CheckoutInput = z.infer<typeof checkoutSchema> & {
  items: { sku: string; quantity: number }[];
};

export interface CartLine {
  product: Product;
  quantity: number;
}
