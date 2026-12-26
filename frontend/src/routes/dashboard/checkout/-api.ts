import { apiFetch } from "@/lib/api-client";
import type { Sale } from "@/lib/sale";
import type { CheckoutInput } from "./-type";

export function submitCheckout(input: CheckoutInput): Promise<Sale> {
  return apiFetch<Sale>("/sales/checkout/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
