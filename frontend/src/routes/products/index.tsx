import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { Package } from "lucide-react";
import { Container } from "@/components/container";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { HeroBackground } from "@/components/hero-background";
import { HeroTitle } from "@/components/hero-title";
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

const GRID_CLASS = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/** Every store's products, for anyone. */
function CatalogPage() {
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { data } = useQuery(catalogQueryOptions(filters));

  return (
    <div className="bg-card">
      <section className="relative isolate">
        <HeroBackground />
        <Container className="pt-14 pb-10 text-center lg:pt-20 lg:pb-14">
          <HeroTitle>Find what you need, shop by shop</HeroTitle>
          <p className="mx-auto mt-3 mb-9 max-w-xl text-lg text-pretty text-muted-foreground">
            See what each store sells, what it costs, and how to reach them.
          </p>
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
        </Container>
      </section>
      <Container className="space-y-8 pb-20 lg:pb-24">
        <Results
          filters={filters}
          onPageChange={(page) => void navigate({ search: (current) => ({ ...current, page }) })}
        />
      </Container>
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
          <Skeleton key={index} className="h-96 rounded-2xl" />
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
