import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { Package } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { ProductCard } from "@/components/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { CATALOG_PAGE_SIZE } from "./-api";
import { CatalogFilters } from "./-components/catalog-filters";
import { catalogQueryOptions } from "./-queries";
import { catalogSearchSchema } from "./-schema";
import type { CatalogFilters as Filters } from "./-type";

export const Route = createFileRoute("/products/")({
  validateSearch: catalogSearchSchema,
  component: CatalogPage,
});

const GRID_CLASS = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/** Every store's products, for anyone. */
function CatalogPage() {
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { data } = useQuery(catalogQueryOptions(filters));

  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="See what each store sells, and where to find it." />
      <CatalogFilters
        filters={filters}
        storeName={data?.results.find(({ store }) => store.id === filters.store)?.store.name}
        onChange={(patch) =>
          // Other results start again from page 1.
          void navigate({
            search: (current) => ({ ...current, ...patch, page: undefined }),
            replace: true,
          })
        }
      />
      <Results
        filters={filters}
        onPageChange={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
      />
    </div>
  );
}

interface ResultsProps {
  filters: Filters;
  onPageChange: (page: number) => void;
}

function Results({ filters, onPageChange }: ResultsProps) {
  const { data, error, refetch, isPlaceholderData } = useQuery(catalogQueryOptions(filters));
  if (error) {
    return (
      <ErrorState
        title="Couldn't load products"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!data) {
    return (
      <div className={GRID_CLASS}>
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-96 rounded-xl" />
        ))}
      </div>
    );
  }
  if (data.count === 0) {
    const isFiltered = filters.search || filters.store || filters.category || filters.added;
    return (
      <EmptyState
        icon={Package}
        title={isFiltered ? "No products match" : "No products yet"}
        description={isFiltered ? "Try a different search, category, or date." : undefined}
      />
    );
  }
  return (
    <>
      <ul className={cn(GRID_CLASS, isPlaceholderData && "opacity-60")}>
        {data.results.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
      <Pagination
        label="Product pages"
        page={filters.page ?? 1}
        pageSize={CATALOG_PAGE_SIZE}
        total={data.count}
        onChange={onPageChange}
      />
    </>
  );
}
