import { apiFetch } from "@/lib/api-client";
import type {
  BestSeller,
  DailyStock,
  InventoryAlertsResponse,
  StockMovement,
  StockMovementCreateInput,
  StockMovementFilters,
  StockMovementPage,
} from "./-type";

/** Movements on each page. Set by the server. */
export const MOVEMENTS_PAGE_SIZE = 20;

export function fetchStockMovements({
  sku,
  search,
  movementType,
  page,
}: StockMovementFilters): Promise<StockMovementPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (sku) {
    params.set("sku", sku);
  }
  if (search) {
    params.set("search", search);
  }
  if (movementType) {
    params.set("movement_type", movementType);
  }
  return apiFetch<StockMovementPage>(`/inventory/stock-movements/?${params}`);
}

export function createStockMovement(input: StockMovementCreateInput): Promise<StockMovement> {
  return apiFetch<StockMovement>("/inventory/stock-movements/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchDailyStock(sku?: string): Promise<DailyStock[]> {
  const query = sku ? `?${new URLSearchParams({ sku })}` : "";
  return apiFetch<DailyStock[]>(`/inventory/stock-movements/daily/${query}`);
}

export function fetchBestSellers(): Promise<BestSeller[]> {
  return apiFetch<BestSeller[]>("/inventory/stock-movements/best-sellers/");
}

export function fetchInventoryAlerts(): Promise<InventoryAlertsResponse> {
  return apiFetch<InventoryAlertsResponse>("/inventory/alerts/");
}
