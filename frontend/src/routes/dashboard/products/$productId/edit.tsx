import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { ProductForm } from "../-components/product-form";
import { ProductLoader } from "../-components/product-loader";
import { categoriesQueryOptions } from "../-queries";

export const Route = createFileRoute("/dashboard/products/$productId/edit")({
  component: EditProductPage,
});

function EditProductPage() {
  const { user } = useAuth();
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const { data: categories } = useQuery({
    ...categoriesQueryOptions(),
    // Categories can be added in another tab while this form is open.
    refetchOnWindowFocus: "always",
  });
  const details = { to: "/dashboard/products/$productId", params: { productId } } as const;

  if (!canManageStore(user)) {
    return <Navigate {...details} replace />;
  }
  return (
    <div className="space-y-6">
      <BackLink {...details}>Product details</BackLink>
      <ProductLoader id={productId}>
        {(product) => (
          <>
            <PageHeader title={`Edit ${product.name}`} />
            <ProductForm
              key={product.id}
              product={product}
              // Until the list arrives, the product's own category is enough to show the form.
              categories={categories ?? [product.category]}
              onSaved={() => void navigate({ ...details, replace: true })}
            />
          </>
        )}
      </ProductLoader>
    </div>
  );
}
