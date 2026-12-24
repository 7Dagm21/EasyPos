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
import { useUpdateMember } from "../-queries";
import { memberDetailsSchema } from "../-schema";
import type { Member } from "../-type";

interface EditMemberDialogProps {
  member: Member;
  onClose: () => void;
  onSaved: () => void;
}

export function EditMemberDialog({ member, onClose, onSaved }: EditMemberDialogProps) {
  const update = useUpdateMember(member.id);
  const form = useForm({
    schema: memberDetailsSchema,
    initialValues: {
      full_name: member.full_name,
      email: member.email,
      phone: member.phone ?? "",
    },
    onSubmit: async (input) => {
      await update.mutateAsync(input);
      onSaved();
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit details</DialogTitle>
          <DialogDescription>
            Their username, @{member.username}, and password stay the same.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <FormField {...form.field("full_name")} label="Full name" autoComplete="off" />
          <FormField {...form.field("email")} type="email" label="Email" autoComplete="off" />
          <FormField
            {...form.field("phone")}
            type="tel"
            label="Phone number (optional)"
            placeholder="0911223344"
            hint={member.otp_enabled && "Changing it turns off their sign-in codes."}
            autoComplete="off"
          />
          <FormStatus error={form.formError} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Saving..." : "Save details"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
