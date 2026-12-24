import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateStockData, queryKeys } from "@/lib/query-keys";
import { createStockMovement, fetchInventoryAlerts, fetchStockMovements } from "./-api";
import type { StockMovementCreateInput, StockMovementFilters } from "./-type";

export const stockMovementsQueryOptions = (filters: StockMovementFilters = {}) => {
  const normalized: StockMovementFilters = {
    sku: filters.sku?.trim().toUpperCase() || undefined,
    movementType: filters.movementType,
  };
  return queryOptions({
    queryKey: [...queryKeys.inventory, "movements", normalized],
    queryFn: () => fetchStockMovements(normalized),
    staleTime: 15_000,
  });
};

export const inventoryAlertsQueryOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.inventory, "alerts"],
    queryFn: fetchInventoryAlerts,
    staleTime: 15_000,
  });

export function useCreateStockMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StockMovementCreateInput) => createStockMovement(input),
    onSuccess: () => invalidateStockData(queryClient),
  });
}
