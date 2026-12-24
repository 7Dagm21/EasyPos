import { Link } from "@tanstack/react-router";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { TextareaField } from "@/components/textarea-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useCreateCategory, useUpdateCategory } from "../-queries";
import { categorySchema } from "../-schema";
import type { Category } from "../-type";

interface CategoryFormProps {
  /** Leave undefined to add a new category. */
  category?: Category;
  onSaved: (category: Category) => void;
}

export function CategoryForm({ category, onSaved }: CategoryFormProps) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const form = useForm({
    schema: categorySchema,
    initialValues: { name: category?.name ?? "", description: category?.description ?? "" },
    onSubmit: async (input) =>
      onSaved(
        category
          ? await update.mutateAsync({ id: category.id, input })
          : await create.mutateAsync(input),
      ),
  });

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
          <FormField {...form.field("name")} label="Name" autoComplete="off" />
          <TextareaField {...form.field("description")} label="Description (optional)" />
          <FormStatus error={form.formError} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" asChild>
              <Link to="/dashboard/products/categories">Cancel</Link>
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Saving..." : category ? "Save changes" : "Add category"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
