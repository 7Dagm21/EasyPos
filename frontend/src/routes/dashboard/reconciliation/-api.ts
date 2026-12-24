import { apiFetch } from "@/lib/api-client";
import type { Sale } from "@/routes/dashboard/checkout/-type";
import type { ReconciliationSummary } from "./-type";

export async function fetchSales(): Promise<Sale[]> {
  const data = await apiFetch<{ sales: Sale[] }>("/sales/");
  return data.sales;
}

export function fetchReconciliationSummary(): Promise<ReconciliationSummary> {
  return apiFetch<ReconciliationSummary>("/reconciliation/summary/");
}
