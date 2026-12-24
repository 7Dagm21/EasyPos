import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useForm } from "@/lib/use-form";
import { useCreateStore } from "../-queries";
import { newStoreSchema } from "../-schema";
import type { Workspace } from "../-type";

interface NewStoreDialogProps {
  onClose: () => void;
  onCreated: (store: Workspace) => void;
}

export function NewStoreDialog({ onClose, onCreated }: NewStoreDialogProps) {
  const create = useCreateStore();
  const form = useForm({
    schema: newStoreSchema,
    initialValues: { name: "" },
    onSubmit: async ({ name }) => {
      onCreated(await create.mutateAsync(name));
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New store</DialogTitle>
          <DialogDescription>
            You&apos;ll be its owner. It starts empty and opens right away, so you can add products
            and members.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <FormField {...form.field("name")} id="new_store_name" label="Store name" autoComplete="off" />
          <FormStatus error={form.formError} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Creating..." : "Create store"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
