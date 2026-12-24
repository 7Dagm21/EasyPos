import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StoreDetails } from "./-components/store-details";
import { StoreForm } from "./-components/store-form";
import { WorkspacesCard } from "./-components/workspaces-card";
import { storeQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/store")({
  component: StorePage,
});

function StorePage() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const { data: store, error, refetch } = useQuery(storeQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store details"
        description={isOwner ? "The name your team sees across EasyPOS." : "The store you work in."}
      />
      {store ? (
        isOwner ? (
          <StoreForm key={store.id} store={store} />
        ) : (
          <StoreDetails store={store} />
        )
      ) : error ? (
        <ErrorState
          title="Couldn't load your store"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-60 rounded-xl" />
      )}
      <WorkspacesCard canCreate={user?.role === "owner" || user?.role === "manager"} />
    </div>
  );
}
