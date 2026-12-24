import { z } from "zod";
import { unitsField } from "@/lib/number-field";
import { STOCK_STATUSES } from "@/lib/stock-status";

export const inventorySearchSchema = z.object({
  status: z.enum(STOCK_STATUSES).optional().catch(undefined),
  tab: z.enum(["stock", "history"]).optional().catch(undefined),
  /** Show the history of one product only. */
  sku: z.string().min(1).toUpperCase().optional().catch(undefined),
  /** ID of the product whose stock is being updated in the dialog. */
  update: z.number().optional().catch(undefined),
});

/** What people can record by hand. "remove" and "count" are both saved as corrections. */
export const STOCK_ACTIONS = ["receive", "restock", "remove", "count"] as const;

export const stockChangeSchema = z
  .object({
    action: z.enum(STOCK_ACTIONS),
    amount: unitsField("Enter a number."),
    reference: z.string().trim().max(64, "Use at most 64 characters."),
    reason: z.string().trim().max(255, "Use at most 255 characters."),
  })
  .superRefine(({ action, amount, reason }, context) => {
    if (action !== "count" && amount === 0) {
      context.addIssue({ code: "custom", path: ["amount"], message: "Enter at least 1." });
    }
    if ((action === "remove" || action === "count") && !reason) {
      context.addIssue({ code: "custom", path: ["reason"], message: "Say why the stock changed." });
    }
  });
