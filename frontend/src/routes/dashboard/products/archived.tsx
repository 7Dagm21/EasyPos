import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Archive } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { usePages } from "@/lib/use-pages";
import { ArchiveProductDialog } from "./-components/archive-product-dialog";
import { ProductTable } from "./-components/product-table";
import { productsQueryOptions } from "./-queries";
import type { Product } from "./-type";

export const Route = createFileRoute("/dashboard/products/archived")({
  component: ArchivedProductsPage,
});

function ArchivedProductsPage() {
  const { data, error, refetch } = useQuery(productsQueryOptions({ includeInactive: true }));
  const archived = data?.filter(({ is_active }) => !is_active) ?? [];
  const { visible, pagination } = usePages(archived, 10);
  const [restoring, setRestoring] = useState<Product | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Archived products"
        description="These can't be sold. Restore one to sell it again."
      />
      {data ? (
        visible.length > 0 ? (
          <>
            <ProductTable products={visible} onArchive={setRestoring} />
            <Pagination label="Archived product pages" {...pagination} />
          </>
        ) : (
          <EmptyState icon={Archive} title="No archived products" />
        )
      ) : error ? (
        <ErrorState
          title="Couldn't load archived products"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-60 rounded-2xl" />
      )}
      {restoring && (
        <ArchiveProductDialog
          product={restoring}
          onClose={() => setRestoring(null)}
          onDone={() => setRestoring(null)}
        />
      )}
    </div>
  );
}
