import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorState } from "@/components/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { productQueryOptions } from "../-queries";
import type { Product } from "../-type";

interface ProductLoaderProps {
  id: string;
  children: (product: Product) => ReactNode;
}

/** Loads one product, and says so when it can't be shown. */
export function ProductLoader({ id, children }: ProductLoaderProps) {
  const { data: product, error, isFetching, refetch } = useQuery(productQueryOptions(id));

  if (product) {
    return children(product);
  }
  // A product that was just added is missing until the list has been loaded again.
  if (isFetching) {
    return <Skeleton className="h-80 rounded-2xl" />;
  }
  return (
    <ErrorState
      title="Couldn't open this product"
      message={error?.message ?? "Your store has no such product."}
      onRetry={() => void refetch()}
    />
  );
}
