import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { ProductGallery } from "@/components/product-gallery";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { StoreCard } from "../-components/store-card";
import { catalogProductQueryOptions } from "../-queries";
import type { CatalogProductDetails } from "../-type";

export const Route = createFileRoute("/products/$productId/")({
  component: CatalogProductPage,
});

function CatalogProductPage() {
  const { productId } = Route.useParams();
  return (
    <div className="space-y-6">
      <BackLink to="/products">Products</BackLink>
      <ProductLoader id={productId} />
    </div>
  );
}

function ProductLoader({ id }: { id: string }) {
  const { data: product, error, refetch } = useQuery(catalogProductQueryOptions(id));
  if (product) {
    return <Details key={product.id} product={product} />;
  }
  if (error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState
        icon={Package}
        title="This product isn't available"
        description="It may no longer be on sale."
      />
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Couldn't load the product"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  return <Skeleton className="h-96 rounded-2xl" />;
}

/** Pictures and description on the left, everything for buying it on the right. */
function Details({ product }: { product: CatalogProductDetails }) {
  return (
    <div className="grid items-start gap-6 md:grid-cols-2 md:grid-rows-[auto_1fr] lg:gap-8">
      <ProductGallery product={product} className="max-w-none" />
      {/* Right after the pictures on phones. */}
      <div className="md:sticky md:top-22 md:col-start-2 md:row-span-2 md:row-start-1">
        <StoreCard product={product} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Description</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="break-words whitespace-pre-line text-muted-foreground">
            {product.description || "The store hasn't described this product yet."}
          </p>
          <dl className="grid grid-cols-2 gap-4 border-t pt-4">
            <div>
              <dt className="text-muted-foreground">Added</dt>
              <dd className="mt-1 font-medium">{formatDay(product.added_on)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last updated</dt>
              <dd className="mt-1 font-medium">{formatDay(product.updated_on)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

/** Without a time, a date is read as UTC and can show as the day before. */
const formatDay = (day: string) => formatDate(`${day}T00:00`);
