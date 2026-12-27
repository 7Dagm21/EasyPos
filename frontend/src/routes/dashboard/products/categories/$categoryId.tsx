import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BackLink } from "@/components/back-link";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryForm } from "../-components/category-form";
import { categoryQueryOptions } from "../-queries";

export const Route = createFileRoute("/dashboard/products/categories/$categoryId")({
  component: EditCategoryPage,
});

function EditCategoryPage() {
  const { categoryId } = Route.useParams();
  const navigate = useNavigate();
  const { data: category, error, isPending, refetch } = useQuery(categoryQueryOptions(categoryId));

  return (
    <div className="space-y-6">
      <BackLink to="/dashboard/products/categories">Categories</BackLink>
      {category ? (
        <>
          <PageHeader title={`Edit ${category.name}`} />
          <CategoryForm
            key={category.id}
            category={category}
            onSaved={({ id }) =>
              void navigate({ to: "/dashboard/products/categories", search: { saved: id } })
            }
          />
        </>
      ) : isPending ? (
        <Skeleton className="h-60 rounded-2xl" />
      ) : (
        <ErrorState
          title="Couldn't open this category"
          message={error?.message ?? "Your store has no such category."}
          onRetry={() => void refetch()}
        />
      )}
    </div>
  );
}
