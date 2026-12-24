import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FilterChips } from "@/components/filter-chips";
import { PageHeader } from "@/components/page-header";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { productsQueryOptions } from "@/routes/dashboard/products/-queries";
import type { Product } from "@/routes/dashboard/products/-type";
import { ProductCard } from "./-home/product-card";

export const Route = createFileRoute("/")({
  component: HomePage,
});

const GRID_CLASS = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

function HomePage() {
  const { data: products, error, refetch } = useQuery(productsQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="Prices and availability in your store." />
      {products ? (
        products.length > 0 ? (
          <ProductList products={products} />
        ) : (
          <NoProducts />
        )
      ) : error ? (
        <ErrorState
          title="Couldn't load products"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className={GRID_CLASS}>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-32 rounded-xl" />
          ))}
        </div>
      )}
    </div>
  );
}

function matches(product: Product, search: string): boolean {
  return [product.name, product.sku, product.barcode, product.category.name].some((text) =>
    text.toLowerCase().includes(search),
  );
}

/** Every product is already loaded, so filtering here is instant. */
function ProductList({ products }: { products: Product[] }) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);

  const categories = [...new Map(products.map(({ category }) => [category.id, category])).values()]
    .sort((a, b) => a.name.localeCompare(b.name));
  // The chosen category can disappear when products are reloaded.
  const activeId = categories.some(({ id }) => id === categoryId) ? categoryId : null;
  const text = search.trim().toLowerCase();
  const visible = products.filter(
    (product) =>
      (activeId === null || product.category.id === activeId) && matches(product, text),
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <SearchInput
          label="Search products"
          placeholder="Search by name, SKU, or barcode"
          value={search}
          onChange={setSearch}
        />
        {categories.length > 1 && (
          <FilterChips
            label="Category"
            value={activeId}
            onChange={setCategoryId}
            options={[
              { value: null, label: "All" },
              ...categories.map(({ id, name }) => ({ value: id, label: name })),
            ]}
          />
        )}
      </div>
      <p role="status" className="sr-only">
        {visible.length} products shown
      </p>
      {visible.length > 0 ? (
        <ul className={GRID_CLASS}>
          {visible.map((product) => (
            <li key={product.id}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Package}
          title="No products match"
          description="Try a different search or category."
        />
      )}
    </div>
  );
}

function NoProducts() {
  const { user } = useAuth();
  const canAdd = user?.role === "owner" || user?.role === "manager";
  return (
    <EmptyState
      icon={Package}
      title="No products yet"
      description={canAdd ? "Add your first product to start selling." : undefined}
    >
      {canAdd && (
        <Button asChild className="mt-2">
          <Link to="/dashboard/products">Add products</Link>
        </Button>
      )}
    </EmptyState>
  );
}
