import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FolderOpen, FolderPlus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryList } from "../-components/category-list";
import { categoriesQueryOptions } from "../-queries";
import { categorySearchSchema } from "../-schema";

export const Route = createFileRoute("/dashboard/products/categories/")({
  validateSearch: categorySearchSchema,
  component: CategoriesPage,
});

function CategoriesPage() {
  const { saved } = Route.useSearch();
  const [deletedName, setDeletedName] = useState<string>();
  const { data: categories, error, refetch } = useQuery(categoriesQueryOptions());
  const savedName = categories?.find(({ id }) => id === saved)?.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Groups that make products easy to find. You can delete one when no products use it."
      >
        <Button asChild>
          <Link to="/dashboard/products/categories/new">
            <FolderPlus />
            Add category
          </Link>
        </Button>
      </PageHeader>
      <FormStatus
        success={
          deletedName ? `${deletedName} was deleted.` : savedName && `${savedName} was saved.`
        }
      />
      {categories ? (
        categories.length > 0 ? (
          <CategoryList
            categories={categories}
            onDeleted={({ name }) => setDeletedName(name)}
          />
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="No categories yet"
            description="Every product needs one, so add your first category here."
          />
        )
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
