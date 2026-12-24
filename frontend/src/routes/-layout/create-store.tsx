import { z } from "zod";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useCreateStore } from "@/routes/settings/-queries";

const createStoreSchema = z.object({
  name: z.string().trim().min(1, "Enter a store name.").max(150, "Use 150 characters or fewer."),
});

/** Shown in place of any page that needs a store, such as after being removed from a team. */
export function CreateStore() {
  const create = useCreateStore();
  const form = useForm({
    schema: createStoreSchema,
    initialValues: { name: "" },
    onSubmit: ({ name }) => create.mutateAsync(name),
  });

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>You don&apos;t belong to a store</CardTitle>
        <CardDescription>
          If you work for one, ask its owner to add you with a new account. You can also start your
          own store here.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <FormField {...form.field("name")} label="Store name" autoComplete="organization" />
          <FormStatus error={form.formError} />
          <Button type="submit" disabled={form.isSubmitting}>
            {form.isSubmitting ? "Creating..." : "Create store"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
