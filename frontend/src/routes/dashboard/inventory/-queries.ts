import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { invalidateStockData, queryKeys } from "@/lib/query-keys";
import {
  createStockMovement,
  fetchBestSellers,
  fetchDailyStock,
  fetchInventoryAlerts,
  fetchStockMovements,
} from "./-api";
import type {
  StockChangeInput,
  StockMovementCreateInput,
  StockMovementFilters,
} from "./-type";

export const stockMovementsQueryOptions = (filters: StockMovementFilters) =>
  queryOptions({
    queryKey: [...queryKeys.inventory, "movements", filters],
    queryFn: () => fetchStockMovements(filters),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });

/** The last 14 days, for the whole store or one product. */
export const dailyStockQueryOptions = (sku?: string) =>
  queryOptions({
    queryKey: [...queryKeys.inventory, "daily", sku],
    queryFn: () => fetchDailyStock(sku),
    staleTime: 15_000,
  });

export const bestSellersQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.inventory, "best-sellers"],
    queryFn: fetchBestSellers,
    staleTime: 15_000,
  });

export const inventoryAlertsQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.inventory, "alerts"],
    queryFn: fetchInventoryAlerts,
    staleTime: 15_000,
  });

function toMovement(sku: string, input: StockChangeInput): StockMovementCreateInput {
  const { action, amount, reference, reason } = input;
  const details = { sku, reference, reason };
  switch (action) {
    case "receive":
      return { ...details, movement_type: "receiving", quantity: amount };
    case "restock":
      return { ...details, movement_type: "restock", quantity: amount };
    case "remove":
      return { ...details, movement_type: "correction", quantity_delta: -amount };
    case "count":
      return { ...details, movement_type: "correction", new_stock: amount };
  }
}

export function useChangeStock(sku: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StockChangeInput) => createStockMovement(toMovement(sku, input)),
    onSuccess: () => invalidateStockData(queryClient),
  });
}
