import { apiFetch } from "@/lib/api-client";
import type {
  InventoryAlertsResponse,
  StockMovement,
  StockMovementCreateInput,
  StockMovementFilters,
} from "./-type";

export function fetchStockMovements(filters: StockMovementFilters = {}): Promise<StockMovement[]> {
  const params = new URLSearchParams();
  if (filters.sku) {
    params.set("sku", filters.sku);
  }
  if (filters.movementType) {
    params.set("movement_type", filters.movementType);
  }
  const qs = params.toString();
  return apiFetch<StockMovement[]>(`/inventory/stock-movements/${qs ? `?${qs}` : ""}`);
}

export function createStockMovement(input: StockMovementCreateInput): Promise<StockMovement> {
  return apiFetch<StockMovement>("/inventory/stock-movements/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchInventoryAlerts(): Promise<InventoryAlertsResponse> {
  return apiFetch<InventoryAlertsResponse>("/inventory/alerts/");
}
