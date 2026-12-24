import { apiFetch } from "@/lib/api-client";
import type {
  Category,
  CategoryInput,
  Product,
  ProductCreateInput,
  ProductFilters,
  ProductUpdateInput,
} from "./-type";

export function fetchProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const params = new URLSearchParams();
  if (filters.search) {
    params.set("search", filters.search);
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.stockStatus) {
    params.set("stock_status", filters.stockStatus);
  }
  if (filters.includeInactive) {
    params.set("include_inactive", "true");
  }
  const qs = params.toString();
  return apiFetch<Product[]>(`/inventory/products/${qs ? `?${qs}` : ""}`);
}

export function createProduct(input: ProductCreateInput): Promise<Product> {
  return apiFetch<Product>("/inventory/products/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateProduct(sku: string, input: Partial<ProductUpdateInput>): Promise<Product> {
  return apiFetch<Product>(`/inventory/products/${encodeURIComponent(sku)}/`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function archiveProduct(sku: string): Promise<null> {
  return apiFetch<null>(`/inventory/products/${encodeURIComponent(sku)}/`, {
    method: "DELETE",
  });
}

export function fetchCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/inventory/categories/");
}

export function createCategory(input: CategoryInput): Promise<Category> {
  return apiFetch<Category>("/inventory/categories/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateCategory(id: number, input: Partial<CategoryInput>): Promise<Category> {
  return apiFetch<Category>(`/inventory/categories/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteCategory(id: number): Promise<null> {
  return apiFetch<null>(`/inventory/categories/${id}/`, {
    method: "DELETE",
  });
}
