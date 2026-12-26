import type { PaymentMethod } from "@/lib/payment-methods";

/** One line of a sale, as it was when sold. */
export interface SaleItem {
  sku: string;
  name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

/** A completed sale, which is also its receipt. */
export interface Sale {
  id: number;
  receipt_number: string;
  store_name: string;
  cashier_username: string;
  /** Empty for a walk-in customer. */
  customer_name: string;
  payment_method: PaymentMethod;
  total: number;
  currency: string;
  items: SaleItem[];
  created_at: string;
}
