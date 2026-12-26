import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { TextareaField } from "@/components/textarea-field";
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
import { useCloseShift } from "../-queries";
import { closeShiftSchema } from "../-schema";
import type { ClosedShift } from "../-type";

interface CloseShiftDialogProps {
  onClose: () => void;
  onClosed: (shift: ClosedShift) => void;
}

/** The expected cash is only shown afterwards, so people enter what they really counted. */
export function CloseShiftDialog({ onClose, onClosed }: CloseShiftDialogProps) {
  const close = useCloseShift();
  const form = useForm({
    schema: closeShiftSchema,
    initialValues: { counted_cash: "", notes: "" },
    onSubmit: async (input) => onClosed(await close.mutateAsync(input)),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close your shift</DialogTitle>
          <DialogDescription>
            Count all the cash you have now, including what you started with. You can&apos;t change it
            after closing.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <FormField
            {...form.field("counted_cash")}
            label="Cash counted (ETB)"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            autoFocus
          />
          <TextareaField {...form.field("notes")} label="Note (optional)" rows={2} />
          <FormStatus error={form.formError} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Closing..." : "Close shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
