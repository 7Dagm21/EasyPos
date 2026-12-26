import { apiFetch } from "@/lib/api-client";
import type {
  ClosedShift,
  CloseShiftInput,
  OpenShift,
  OpenShiftInput,
  ShiftPage,
} from "./-type";

/** Shifts on each page. Set by the server. */
export const SHIFTS_PAGE_SIZE = 20;

export function fetchShifts(page: number): Promise<ShiftPage> {
  return apiFetch<ShiftPage>(`/reconciliation/shifts/?page=${page}`);
}

/** The signed-in user's open shift, or null. */
export function fetchCurrentShift(): Promise<OpenShift | null> {
  return apiFetch<OpenShift | null>("/reconciliation/shifts/current/");
}

export function openShift(input: OpenShiftInput): Promise<OpenShift> {
  return apiFetch<OpenShift>("/reconciliation/shifts/open/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function closeShift(input: CloseShiftInput): Promise<ClosedShift> {
  return apiFetch<ClosedShift>("/reconciliation/shifts/close/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
