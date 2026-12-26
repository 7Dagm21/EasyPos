import { z } from "zod";
import { moneyField } from "@/lib/number-field";

export const openShiftSchema = z.object({
  opening_float: moneyField("Enter the cash you start with, or 0."),
});

export const closeShiftSchema = z.object({
  counted_cash: moneyField("Enter the cash you counted, or 0."),
  notes: z.string().trim().max(255, "Use at most 255 characters."),
});
