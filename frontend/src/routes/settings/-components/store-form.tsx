import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useUpdateStore } from "../-queries";
import { storeSchema } from "../-schema";
import type { Workspace } from "../-type";

export function StoreForm({ store }: { store: Workspace }) {
  const update = useUpdateStore(store.id);
  const form = useForm({
    schema: storeSchema,
    initialValues: { name: store.name, description: store.description },
    onSubmit: (input) => update.mutateAsync(input),
  });
  const isChanged =
    form.values.name.trim() !== store.name ||
    form.values.description.trim() !== store.description;

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
          <FormField
            {...form.field("name")}
            label="Store name"
            autoComplete="organization"
          />
          <FormField
            {...form.field("description")}
            label="Description (optional)"
          />
          <FormStatus
            error={form.formError}
            success={form.isSaved && "Store details are saved."}
          />
          <Button type="submit" disabled={!isChanged} isBusy={form.isSubmitting}>
            {form.isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
