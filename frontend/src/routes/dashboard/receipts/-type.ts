import type { z } from "zod";
import type { Sale } from "@/lib/sale";
import type { receiptSearchSchema } from "./-schema";

export type ReceiptFilters = z.infer<typeof receiptSearchSchema>;

export interface ReceiptPage {
  /** Receipts on all pages together. */
  count: number;
  results: Sale[];
}
