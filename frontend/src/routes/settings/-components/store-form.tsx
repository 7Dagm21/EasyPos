import { type FormEvent, useState } from "react";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUpdateStore } from "../-queries";
import { storeSchema } from "../-schema";
import type { Store } from "../-type";
import { FormStatus } from "./form-status";

export function StoreForm({ store }: { store: Store }) {
  const [values, setValues] = useState({ name: store.name, description: store.description });
  const [errors, setErrors] = useState<{ name?: string[]; description?: string[] }>({});
  const update = useUpdateStore();

  const isChanged =
    values.name.trim() !== store.name || values.description.trim() !== store.description;

  function change(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    update.reset();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = storeSchema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});
    update.mutate(result.data, {
      onSuccess: (saved) => setValues({ name: saved.name, description: saved.description }),
    });
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <FormField
            id="store_name"
            label="Store name"
            value={values.name}
            onChange={(event) => change("name", event.target.value)}
            error={errors.name?.[0]}
            autoComplete="organization"
          />
          <FormField
            id="store_description"
            label="Description (optional)"
            value={values.description}
            onChange={(event) => change("description", event.target.value)}
            error={errors.description?.[0]}
          />
          <FormStatus
            error={update.error?.message}
            success={update.isSuccess && "Store details are saved."}
          />
          <Button type="submit" disabled={!isChanged || update.isPending}>
            {update.isPending ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
