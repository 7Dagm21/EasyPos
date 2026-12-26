import { apiFetch } from "@/lib/api-client";
import type { Sale } from "@/lib/sale";
import type { ReceiptFilters, ReceiptPage } from "./-type";

/** Receipts on each page. Set by the server. */
export const RECEIPTS_PAGE_SIZE = 20;

function toParams({ search, from, to }: ReceiptFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (search) {
    params.set("search", search);
  }
  if (from) {
    params.set("date_from", from);
  }
  if (to) {
    params.set("date_to", to);
  }
  return params;
}

export function fetchReceipts(filters: ReceiptFilters): Promise<ReceiptPage> {
  const params = toParams(filters);
  params.set("page", String(filters.page ?? 1));
  return apiFetch<ReceiptPage>(`/sales/?${params}`);
}

/** Every matching receipt, not only one page. */
export function fetchReceiptsCsv(filters: ReceiptFilters): Promise<string> {
  return apiFetch<string>(`/sales/export/?${toParams(filters)}`);
}

export function fetchReceipt(receiptNumber: string): Promise<Sale> {
  return apiFetch<Sale>(`/sales/${encodeURIComponent(receiptNumber)}/`);
}
