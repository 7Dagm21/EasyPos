import type { z } from "zod";
import type { closeShiftSchema, openShiftSchema } from "./-schema";

export type OpenShiftInput = z.infer<typeof openShiftSchema>;
export type CloseShiftInput = z.infer<typeof closeShiftSchema>;

interface ShiftDetails {
  id: number;
  cashier_username: string;
  opened_at: string;
  sales_count: number;
  opening_float: number;
  notes: string;
}

export interface OpenShift extends ShiftDetails {
  closed_at: null;
  expected_cash: null;
  counted_cash: null;
  variance: null;
}

export interface ClosedShift extends ShiftDetails {
  closed_at: string;
  /** The opening float plus the shift's cash sales. */
  expected_cash: number;
  counted_cash: number;
  /** Below 0 when cash is missing. */
  variance: number;
}

export type Shift = OpenShift | ClosedShift;

export interface ShiftPage {
  /** Shifts on all pages together. */
  count: number;
  results: Shift[];
}
