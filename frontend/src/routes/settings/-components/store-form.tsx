import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useUpdateStore } from "../-queries";
import { storeSchema } from "../-schema";
import type { Workspace } from "../-type";

const FIELDS = ["name", "description", "phone", "email", "address"] as const;

function detailsOf({ name, description, phone, email, address }: Workspace) {
  return { name, description, phone, email, address };
}

export function StoreForm({ store }: { store: Workspace }) {
  const update = useUpdateStore(store.id);
  const form = useForm({
    schema: storeSchema,
    initialValues: detailsOf(store),
    // The server can change the phone number, by adding the country code.
    onSubmit: async (input): Promise<void> => {
      form.reset(detailsOf(await update.mutateAsync(input)));
    },
  });
  const saved = detailsOf(store);
  const isChanged = FIELDS.some((name) => form.values[name].trim() !== saved[name]);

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
          <fieldset className="space-y-5 border-t pt-5">
            <legend className="sr-only">Contact details</legend>
            <div>
              <p className="font-medium">Contact details</p>
              <p className="text-sm text-muted-foreground">
                Optional. Everyone can see them on your products&apos; pages.
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField {...form.field("phone")} label="Phone" type="tel" placeholder="0911223344" />
              <FormField {...form.field("email")} label="Email" type="email" />
            </div>
            <FormField
              {...form.field("address")}
              label="Address"
              hint="Such as Bole Road, next to the bank, Addis Ababa."
            />
          </fieldset>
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
