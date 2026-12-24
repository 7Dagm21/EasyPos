import type { z } from "zod";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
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
import { useAddMember } from "../-queries";
import { memberSchema } from "../-schema";
import type { Member } from "../-type";
import { RolePicker } from "./role-picker";

const EMPTY: z.input<typeof memberSchema> = {
  full_name: "",
  username: "",
  email: "",
  phone: "",
  password: "",
  role: "cashier",
};

interface AddMemberDialogProps {
  onClose: () => void;
  onAdded: (member: Member) => void;
  /** Managers may add cashiers only. */
  canChooseRole: boolean;
}

/** Mount only while open, so each use starts with an empty form. */
export function AddMemberDialog({ onClose, onAdded, canChooseRole }: AddMemberDialogProps) {
  const add = useAddMember();
  const form = useForm({
    schema: memberSchema,
    initialValues: EMPTY,
    onSubmit: async (input) => {
      onAdded(await add.mutateAsync(input));
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{canChooseRole ? "Add member" : "Add cashier"}</DialogTitle>
          <DialogDescription>
            They sign in with this username, email, or phone number and the password, so share them.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <FormField {...form.field("full_name")} label="Full name" autoComplete="off" />
          <FormField {...form.field("username")} label="Username" autoComplete="off" />
          <FormField {...form.field("email")} type="email" label="Email" autoComplete="off" />
          <FormField
            {...form.field("phone")}
            type="tel"
            label="Phone number (optional)"
            placeholder="0911223344"
            autoComplete="off"
          />
          <PasswordField
            {...form.field("password")}
            label="Password"
            hint="At least 8 characters. They can change it later in Security."
            autoComplete="new-password"
          />
          {canChooseRole && (
            <RolePicker
              value={form.values.role}
              onChange={(role) => form.setValue("role", role)}
            />
          )}
          <FormStatus error={form.formError} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Adding..." : canChooseRole ? "Add member" : "Add cashier"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
