import { z } from "zod";

/** Kept in the address, so going back from a receipt returns to the same results. */
export const receiptSearchSchema = z.object({
  search: z.string().min(1).optional().catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
});
