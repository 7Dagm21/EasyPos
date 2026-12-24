import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StoreForm } from "./-components/store-form";
import { storeQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/store")({
  component: StorePage,
});

function StorePage() {
  const { data: store, error, refetch } = useQuery(storeQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Store details" description="The name your team sees across EasyPOS." />
      {store ? (
        <StoreForm store={store} />
      ) : error ? (
        <ErrorState
          title="Couldn't load your store"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-60 rounded-xl" />
      )}
    </div>
  );
}
