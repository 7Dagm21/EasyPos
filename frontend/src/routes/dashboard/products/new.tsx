import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { BackLink } from "@/components/back-link";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductForm } from "./-components/product-form";
import { categoriesQueryOptions } from "./-queries";

export const Route = createFileRoute("/dashboard/products/new")({
  component: NewProductPage,
});

function NewProductPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: categories, error, refetch } = useQuery({
    ...categoriesQueryOptions(),
    // Categories can be added in another tab while this form is open.
    refetchOnWindowFocus: "always",
  });

  if (!canManageStore(user)) {
    return <Navigate to="/dashboard/products" replace />;
  }
  return (
    <div className="space-y-6">
      <BackLink to="/dashboard/products">Products</BackLink>
      <PageHeader title="Add product" description="It can be sold as soon as it has stock." />
      {categories ? (
        <ProductForm
          categories={categories}
          onSaved={({ id }) =>
            void navigate({
              to: "/dashboard/products/$productId",
              params: { productId: String(id) },
              replace: true,
            })
          }
        />
      ) : error ? (
        <ErrorState
          title="Couldn't load the categories"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}
    </div>
  );
}
