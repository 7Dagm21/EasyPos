import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { fetchCatalog, fetchCatalogChoices, fetchCatalogProduct } from "./-api";
import type { CatalogFilters } from "./-type";

export const catalogQueryOptions = (filters: CatalogFilters) =>
  queryOptions({
    queryKey: [...queryKeys.catalog, "list", filters],
    queryFn: () => fetchCatalog(filters),
    placeholderData: keepPreviousData,
  });

/** The categories of the products on sale, in every store or in one. */
export const catalogChoicesQueryOptions = (store?: number) =>
  queryOptions({
    queryKey: [...queryKeys.catalog, "choices", store ?? null],
    queryFn: () => fetchCatalogChoices(store),
    placeholderData: keepPreviousData,
  });

export const catalogProductQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [...queryKeys.catalog, "product", id],
    queryFn: () => fetchCatalogProduct(id),
  });
