import { keepPreviousData, queryOptions, useMutation } from "@tanstack/react-query";
import { downloadCsv } from "@/lib/download";
import { queryKeys } from "@/lib/query-keys";
import { fetchReceipt, fetchReceipts, fetchReceiptsCsv } from "./-api";
import type { ReceiptFilters } from "./-type";

export const receiptsQueryOptions = (filters: ReceiptFilters) =>
  queryOptions({
    queryKey: [...queryKeys.sales, "list", filters],
    queryFn: () => fetchReceipts(filters),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });

export const receiptQueryOptions = (receiptNumber: string) =>
  queryOptions({
    queryKey: [...queryKeys.sales, "receipt", receiptNumber],
    queryFn: () => fetchReceipt(receiptNumber),
    // A completed sale never changes.
    staleTime: Infinity,
  });

export function useExportReceipts() {
  return useMutation({
    mutationFn: fetchReceiptsCsv,
    onSuccess: (csv, { from, to }) => {
      const parts = ["receipts", from && `from-${from}`, to && `to-${to}`];
      downloadCsv(`${parts.filter(Boolean).join("-")}.csv`, csv);
    },
  });
}
