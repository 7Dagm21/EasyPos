import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateStockData, queryKeys } from "@/lib/query-keys";
import {
  archiveProduct,
  createCategory,
  createProduct,
  deleteCategory,
  fetchCategories,
  fetchProducts,
  updateCategory,
  updateProduct,
} from "./-api";
import type {
  Category,
  CategoryInput,
  Product,
  ProductCreateInput,
  ProductFilters,
  ProductUpdateInput,
} from "./-type";

export const productsQueryOptions = (filters: ProductFilters = {}) => {
  // Normalize so equivalent filters share one cache entry.
  const normalized: ProductFilters = {
    search: filters.search?.trim() || undefined,
    category: filters.category?.trim() || undefined,
    includeInactive: filters.includeInactive || undefined,
  };
  return queryOptions({
    queryKey: [...queryKeys.products, normalized],
    queryFn: () => fetchProducts(normalized),
    staleTime: 15_000,
  });
};

/** One product, archived or not. Undefined when the store has no such product. */
export const productQueryOptions = (id: string) =>
  queryOptions({
    ...productsQueryOptions({ includeInactive: true }),
    select: (products: Product[]) => products.find((product) => String(product.id) === id),
  });

export const categoriesQueryOptions = () =>
  queryOptions({
    queryKey: queryKeys.categories,
    queryFn: fetchCategories,
    staleTime: 30_000,
  });

/** One category. Undefined when the store has no such category. */
export const categoryQueryOptions = (id: string) =>
  queryOptions({
    ...categoriesQueryOptions(),
    select: (categories: Category[]) => categories.find((category) => String(category.id) === id),
  });

export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductCreateInput) => createProduct(input),
    onSuccess: () => invalidateStockData(queryClient),
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sku, input }: { sku: string; input: ProductUpdateInput }) =>
      updateProduct(sku, input),
    onSuccess: () => invalidateStockData(queryClient),
  });
}

/** Archive an active product, or restore an archived one. */
export function useToggleProductArchived() {
  const queryClient = useQueryClient();
  return useMutation<Product | null, Error, Product>({
    mutationFn: (product) =>
      product.is_active
        ? archiveProduct(product.sku)
        : updateProduct(product.sku, { is_active: true }),
    onSuccess: () => invalidateStockData(queryClient),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CategoryInput) => createCategory(input),
    onSuccess: () => invalidateStockData(queryClient),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: CategoryInput }) => updateCategory(id, input),
    onSuccess: () => invalidateStockData(queryClient),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => invalidateStockData(queryClient),
  });
}
