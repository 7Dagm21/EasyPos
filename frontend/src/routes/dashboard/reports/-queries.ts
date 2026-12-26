import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { fetchDailySales, fetchReconciliationSummary, fetchSalesReport } from "./-api";
import type { ReportRange } from "./-type";

export const reconciliationSummaryQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.reconciliation, "summary"],
    queryFn: fetchReconciliationSummary,
    staleTime: 15_000,
  });

/** The last 14 days. */
export const dailySalesQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.reconciliation, "daily"],
    queryFn: fetchDailySales,
    staleTime: 15_000,
  });

export const salesReportQueryOptions = (range: ReportRange) =>
  queryOptions({
    queryKey: [...queryKeys.reconciliation, "report", range],
    queryFn: () => fetchSalesReport(range),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });
