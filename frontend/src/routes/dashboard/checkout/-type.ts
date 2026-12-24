import type { z } from "zod";
import type { Product } from "@/routes/dashboard/products/-type";
import type { checkoutSchema } from "./-schema";

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type PaymentMethod = CheckoutInput["payment_method"];

export interface CartLine {
  product: Product;
  quantity: number;
}

export interface SaleItem {
  sku: string;
  name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Sale {
  id: number;
  receipt_number: string;
  cashier_username: string;
  payment_method: PaymentMethod;
  total: number;
  currency: string;
  items: SaleItem[];
  created_at: string;
}
