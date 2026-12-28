import { apiFetch } from "@/lib/api-client";
import type { CatalogChoices, CatalogFilters, CatalogPage, CatalogProductDetails } from "./-type";

/** Products on each page. Set by the server. */
export const CATALOG_PAGE_SIZE = 24;

export function fetchCatalog(filters: CatalogFilters): Promise<CatalogPage> {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value !== undefined) {
      params.set(name, String(value));
    }
  }
  return apiFetch<CatalogPage>(`/inventory/catalog/?${params}`, { skipAuth: true });
}

export function fetchCatalogChoices(store?: number): Promise<CatalogChoices> {
  return apiFetch<CatalogChoices>(`/inventory/catalog/filters/${store ? `?store=${store}` : ""}`, {
    skipAuth: true,
  });
}

export function fetchCatalogProduct(id: string): Promise<CatalogProductDetails> {
  return apiFetch<CatalogProductDetails>(`/inventory/catalog/${encodeURIComponent(id)}/`, {
    skipAuth: true,
  });
}
