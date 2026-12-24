import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useCreateProduct, useUpdateProduct } from "../-queries";
import { productSchema } from "../-schema";
import type { CategorySummary, Product } from "../-type";

interface ProductFormProps {
  /** Leave undefined to add a new product. */
  product?: Product;
  categories: CategorySummary[];
  onSaved: (product: Product) => void;
}

export function ProductForm({ product, categories, onSaved }: ProductFormProps) {
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const form = useForm({
    schema: productSchema,
    initialValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      sku: product?.sku ?? "",
      barcode: product?.barcode ?? "",
      category_id: String(product?.category.id ?? ""),
      unit_price: product ? String(product.unit_price) : "",
      stock: String(product?.stock ?? 0),
      low_stock_threshold: String(product?.low_stock_threshold ?? 5),
    },
    onSubmit: async (input) => {
      if (product) {
        const { sku: _sku, stock: _stock, ...details } = input;
        onSaved(await update.mutateAsync({ sku: product.sku, input: details }));
      } else {
        onSaved(await create.mutateAsync(input));
      }
    },
  });

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
          <FormField {...form.field("name")} label="Name" autoComplete="off" />
          <TextareaField {...form.field("description")} label="Description (optional)" />
          <div className="space-y-2">
            <SelectField
              id="category_id"
              label="Category"
              placeholder={categories.length > 0 ? "Choose a category" : "No categories yet"}
              options={categories.map(({ id, name }) => ({ value: String(id), label: name }))}
              value={form.values.category_id}
              onChange={(value) => form.setValue("category_id", value)}
              error={form.field("category_id").error}
            />
            {/* A new tab keeps what was typed here. The list is reloaded on the way back. */}
            <Button size="sm" variant="outline" asChild>
              <Link to="/dashboard/products/categories/new" target="_blank">
                Add category
                <ExternalLink aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </Link>
            </Button>
          </div>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <FormField
              {...form.field("sku")}
              label="SKU"
              hint={product ? "This can't be changed." : "Your own short code, such as TEA-100."}
              disabled={Boolean(product)}
              autoComplete="off"
            />
            <FormField
              {...form.field("barcode")}
              label="Barcode (optional)"
              hint="Type it, or click here and scan it."
              autoComplete="off"
              // Scanners press Enter after the code, which would save an unfinished form.
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
            <FormField
              {...form.field("unit_price")}
              label="Price (ETB)"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
            />
            {!product && (
              <FormField
                {...form.field("stock")}
                label="Opening stock"
                type="number"
                inputMode="numeric"
                min="0"
              />
            )}
            <FormField
              {...form.field("low_stock_threshold")}
              label="Low stock warning at"
              type="number"
              inputMode="numeric"
              min="0"
            />
          </div>
          <FormStatus error={form.formError} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" asChild>
              {product ? (
                <Link
                  to="/dashboard/products/$productId"
                  params={{ productId: String(product.id) }}
                >
                  Cancel
                </Link>
              ) : (
                <Link to="/dashboard/products">Cancel</Link>
              )}
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Saving..." : product ? "Save changes" : "Add product"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
