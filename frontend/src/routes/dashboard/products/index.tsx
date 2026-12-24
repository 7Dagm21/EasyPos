import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FolderKanban, Package, PackagePlus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RouteError } from "@/components/route-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryManagerDialog } from "./-components/category-manager-dialog";
import { ProductFormDialog } from "./-components/product-form-dialog";
import { ProductTable } from "./-components/product-table";
import { ProductToolbar } from "./-components/product-toolbar";
import {
  categoriesQueryOptions,
  productsQueryOptions,
  useToggleProductArchived,
} from "./-queries";
import { productSearchSchema } from "./-schema";
import type { Product, ProductSearch } from "./-type";

function toProductFilters({ search, category, archived }: ProductSearch) {
  return { search, category, includeInactive: archived };
}

export const Route = createFileRoute("/dashboard/products/")({
  validateSearch: productSearchSchema,
  loaderDeps: ({ search }) => toProductFilters(search),
  loader: async ({ context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.query({ ...productsQueryOptions(deps), staleTime: "static" }),
      queryClient.query({ ...categoriesQueryOptions(), staleTime: "static" }),
    ]);
  },
  errorComponent: ({ error }) => <RouteError title="Unable to load products" error={error} />,
  component: ProductsPage,
});

function ProductsPage() {
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { data: products } = useSuspenseQuery(productsQueryOptions(toProductFilters(filters)));
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions());
  const archiveMutation = useToggleProductArchived();

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);

  const hasActiveFilters = Boolean(filters.search || filters.category || filters.archived);

  function updateFilters(patch: ProductSearch) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  }

  function resetFilters() {
    void navigate({ search: {}, replace: true });
  }

  function openProductForm(product: Product | null) {
    setEditingProduct(product);
    setProductDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="Manage what your store sells, prices, and categories.">
        <Button variant="outline" onClick={() => setCategoryDialogOpen(true)}>
          <FolderKanban className="mr-1.5 size-4" />
          Manage categories
        </Button>
        <Button onClick={() => openProductForm(null)}>
          <PackagePlus className="mr-1.5 size-4" />
          Add product
        </Button>
      </PageHeader>

      <Card>
        <CardHeader className="space-y-3">
          <div>
            <CardTitle>Product Catalog</CardTitle>
            <CardDescription>
              Showing {products.length} item{products.length === 1 ? "" : "s"}
              {hasActiveFilters ? " matching active filters" : " in the active catalog"}
            </CardDescription>
          </div>
          <ProductToolbar
            filters={filters}
            categories={categories}
            hasActiveFilters={hasActiveFilters}
            onChange={updateFilters}
            onReset={resetFilters}
          />
        </CardHeader>

        <CardContent>
          {archiveMutation.error && (
            <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {archiveMutation.error.message}
            </p>
          )}

          {products.length === 0 ? (
            <EmptyState
              icon={Package}
              title={hasActiveFilters ? "No products match these filters" : "No products yet"}
              description={
                hasActiveFilters
                  ? "Try a different search or category."
                  : "Add your first product to start selling."
              }
            />
          ) : (
            <ProductTable
              products={products}
              onEdit={openProductForm}
              onToggleArchived={archiveMutation.mutate}
            />
          )}
        </CardContent>
      </Card>

      <ProductFormDialog
        open={productDialogOpen}
        onOpenChange={setProductDialogOpen}
        categories={categories}
        product={editingProduct}
      />

      <CategoryManagerDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        categories={categories}
      />
    </div>
  );
}
