import { type FormEvent, useState } from "react";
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
import { UserHandle } from "@/components/user-handle";
import { useUpdateMember } from "../-queries";
import type { Member, MemberRole } from "../-type";
import { RolePicker } from "./role-picker";

interface ChangeRoleDialogProps {
  member: Member & { role: MemberRole };
  onClose: () => void;
  onChanged: () => void;
}

export function ChangeRoleDialog({ member, onClose, onChanged }: ChangeRoleDialogProps) {
  const [role, setRole] = useState(member.role);
  const update = useUpdateMember(member.id);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    update.mutate({ role }, { onSuccess: onChanged });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>They keep their account, password, and past sales.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <UserHandle user={member} size="lg" />
          <RolePicker value={role} onChange={setRole} />
          <FormStatus error={update.error?.message} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={role === member.role} isBusy={update.isPending}>
              {update.isPending ? "Saving..." : "Change role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
