import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { CategoryForm } from "../-components/category-form";

export const Route = createFileRoute("/dashboard/products/categories/new")({
  component: NewCategoryPage,
});

function NewCategoryPage() {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      <BackLink to="/dashboard/products/categories">Categories</BackLink>
      <PageHeader title="Add category" />
      <CategoryForm
        onSaved={({ id }) =>
          void navigate({ to: "/dashboard/products/categories", search: { saved: id } })
        }
      />
    </div>
  );
}
