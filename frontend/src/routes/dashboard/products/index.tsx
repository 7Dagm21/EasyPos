import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Package, PackagePlus } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { matchesProduct } from "@/lib/product-search";
import { usePages } from "@/lib/use-pages";
import { ArchiveProductDialog } from "./-components/archive-product-dialog";
import { ProductCharts } from "./-components/product-charts";
import { ProductTable } from "./-components/product-table";
import { categoriesQueryOptions, productsQueryOptions } from "./-queries";
import { productSearchSchema } from "./-schema";
import type { Category, Product } from "./-type";

export const Route = createFileRoute("/dashboard/products/")({
  validateSearch: productSearchSchema,
  component: ProductsPage,
});

const PAGE_SIZE = 10;

function ProductsPage() {
  const { user } = useAuth();
  const canManage = canManageStore(user);
  const products = useQuery(productsQueryOptions());
  const categories = useQuery(categoriesQueryOptions());
  const [archiving, setArchiving] = useState<Product | null>(null);
  const [notice, setNotice] = useState<string>();
  const error = products.error ?? categories.error;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Products"
        description={
          canManage ? "What your store sells, with prices." : "Look up prices, barcodes, and stock."
        }
      >
        {canManage && (
          <Button asChild>
            <Link to="/dashboard/products/new">
              <PackagePlus />
              Add product
            </Link>
          </Button>
        )}
      </PageHeader>
      <FormStatus success={notice} />

      {products.data && categories.data ? (
        <>
          {canManage && products.data.length > 0 && (
            // On phones the product list comes first.
            <div className="order-last md:order-none">
              <ProductCharts categories={categories.data} />
            </div>
          )}
          <ProductCatalog
            products={products.data}
            categories={categories.data}
            onArchive={
              canManage
                ? (product) => {
                    setNotice(undefined);
                    setArchiving(product);
                  }
                : undefined
            }
          />
        </>
      ) : error ? (
        <ErrorState
          title="Couldn't load products"
          message={error.message}
          onRetry={() => {
            void products.refetch();
            void categories.refetch();
          }}
        />
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}

      {archiving && (
        <ArchiveProductDialog
          product={archiving}
          onClose={() => setArchiving(null)}
          onDone={() => {
            setArchiving(null);
            setNotice(`${archiving.name} was archived.`);
          }}
        />
      )}
    </div>
  );
}

const ALL = "all";

interface ProductCatalogProps {
  products: Product[];
  categories: Category[];
  /** Leave out for cashiers, who can only look. */
  onArchive?: (product: Product) => void;
}

/** Every product is already loaded, so filtering here is instant. */
function ProductCatalog({ products, categories, onArchive }: ProductCatalogProps) {
  const navigate = Route.useNavigate();
  const { category } = Route.useSearch();
  const [search, setSearch] = useState("");
  // Ignore a category that was renamed or deleted since the link was made.
  const activeCategory = categories.find(({ slug }) => slug === category);
  const matching = products.filter(
    (product) =>
      (!activeCategory || product.category.id === activeCategory.id) &&
      matchesProduct(product, search),
  );
  const { visible, pagination, goToFirstPage } = usePages(matching, PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          label="Search products"
          placeholder="Search by name, SKU, or barcode"
          value={search}
          onChange={(value) => {
            setSearch(value);
            goToFirstPage();
          }}
          className="sm:max-w-72"
        />
        <Select
          value={activeCategory?.slug ?? ALL}
          onValueChange={(slug) => {
            goToFirstPage();
            void navigate({ search: slug === ALL ? {} : { category: slug }, replace: true });
          }}
        >
          <SelectTrigger aria-label="Category" className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {categories.map(({ id, slug, name }) => (
              <SelectItem key={id} value={slug}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {visible.length > 0 ? (
        <>
          <ProductTable products={visible} onArchive={onArchive} />
          <Pagination label="Product pages" {...pagination} />
        </>
      ) : products.length > 0 ? (
        <EmptyState
          icon={Package}
          title="No products match"
          description="Try a different search or category."
        />
      ) : (
        <EmptyState
          icon={Package}
          title="No products yet"
          description={onArchive && "Add your first product to start selling."}
        >
          {onArchive && (
            <Button className="mt-2" asChild>
              <Link to="/dashboard/products/new">Add product</Link>
            </Button>
          )}
        </EmptyState>
      )}
    </div>
  );
}
