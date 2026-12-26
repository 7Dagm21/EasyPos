import { apiFetch } from "@/lib/api-client";
import type { DailySales, ReconciliationSummary, ReportRange, SalesReport } from "./-type";

export function fetchReconciliationSummary(): Promise<ReconciliationSummary> {
  return apiFetch<ReconciliationSummary>("/reconciliation/summary/");
}

export function fetchDailySales(): Promise<DailySales[]> {
  return apiFetch<DailySales[]>("/reconciliation/daily/");
}

export function fetchSalesReport({ from, to }: ReportRange): Promise<SalesReport> {
  const params = new URLSearchParams({ date_from: from, date_to: to });
  return apiFetch<SalesReport>(`/reconciliation/reports/sales/?${params}`);
}
