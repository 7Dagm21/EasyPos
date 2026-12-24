import { type FormEvent, useState } from "react";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAddMember } from "../-queries";
import { memberSchema } from "../-schema";
import type { MemberInput, MemberRole } from "../-type";
import { FormStatus } from "./form-status";
import { RoleSelect } from "./role-select";

interface AddMemberDialogProps {
  onClose: () => void;
  /** Managers may add cashiers only. */
  canChooseRole: boolean;
}

/** Mount only while open, so each use starts with an empty form. */
export function AddMemberDialog({ onClose, canChooseRole }: AddMemberDialogProps) {
  const [values, setValues] = useState<MemberInput>({
    full_name: "",
    username: "",
    email: "",
    password: "",
    role: "cashier",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof MemberInput, string[]>>>({});
  const add = useAddMember();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = memberSchema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});
    add.mutate(result.data, { onSuccess: onClose });
  }

  const fieldProps = (field: Exclude<keyof MemberInput, "role">) => ({
    id: `member_${field}`,
    value: values[field],
    error: errors[field]?.[0],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    },
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{canChooseRole ? "Add member" : "Add cashier"}</DialogTitle>
          <DialogDescription>
            They sign in with this username and password, so share both with them.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormField {...fieldProps("full_name")} label="Full name" autoComplete="off" />
          <FormField {...fieldProps("username")} label="Username" autoComplete="off" />
          <FormField {...fieldProps("email")} type="email" label="Email" autoComplete="off" />
          <FormField
            {...fieldProps("password")}
            type="password"
            label="Password"
            hint="At least 4 characters. They can change it later in Security."
            autoComplete="new-password"
          />
          {canChooseRole && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Role</p>
              <RoleSelect
                label="Role"
                value={values.role}
                onChange={(role: MemberRole) => setValues((current) => ({ ...current, role }))}
              />
              <p className="text-sm text-muted-foreground">
                Managers can also edit products and stock, see daily sales, and manage cashiers.
              </p>
            </div>
          )}
          <FormStatus error={add.error?.message} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={add.isPending}>
              {add.isPending ? "Adding..." : canChooseRole ? "Add member" : "Add cashier"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
