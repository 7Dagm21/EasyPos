import { queryOptions } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { fetchReconciliationSummary, fetchSales } from "./-api";

export const salesQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.sales,
    queryFn: fetchSales,
    staleTime: 15_000,
  });

export const reconciliationSummaryQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.reconciliation, "summary"],
    queryFn: fetchReconciliationSummary,
    staleTime: 15_000,
  });
