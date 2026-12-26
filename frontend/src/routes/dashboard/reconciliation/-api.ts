import { apiFetch } from "@/lib/api-client";
import type { DailySales, ReconciliationSummary } from "./-type";

export function fetchReconciliationSummary(): Promise<ReconciliationSummary> {
  return apiFetch<ReconciliationSummary>("/reconciliation/summary/");
}

export function fetchDailySales(): Promise<DailySales[]> {
  return apiFetch<DailySales[]>("/reconciliation/daily/");
}
