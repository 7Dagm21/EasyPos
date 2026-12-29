import type { QueryClient } from "@tanstack/react-query";

/** Root cache key for each kind of server data. Feature queries extend these. */
export const queryKeys = {
  health: ["health"],
  /** Every store's public products. */
  catalog: ["catalog"],
  products: ["products"],
  categories: ["categories"],
  inventory: ["inventory"],
  sales: ["sales"],
  reconciliation: ["reconciliation"],
  shifts: ["shifts"],
  notifications: ["notifications"],
  profile: ["profile"],
  workspaces: ["workspaces"],
  members: ["members"],
} as const;

/** Refresh everything derived from products, categories, or stock levels. */
export async function invalidateStockData(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.catalog }),
    queryClient.invalidateQueries({ queryKey: queryKeys.products }),
    queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
    queryClient.invalidateQueries({ queryKey: queryKeys.inventory }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reconciliation }),
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
  ]);
}
