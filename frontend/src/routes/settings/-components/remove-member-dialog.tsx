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
import { useRemoveMember } from "../-queries";
import type { Member } from "../-type";

interface RemoveMemberDialogProps {
  member: Member;
  onClose: () => void;
  onRemoved: () => void;
}

export function RemoveMemberDialog({ member, onClose, onRemoved }: RemoveMemberDialogProps) {
  const remove = useRemoveMember();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove this member?</DialogTitle>
          <DialogDescription>
            They lose access to this store right away. Their past sales stay in your records. You
            can&apos;t use the same username or email for a new member
            {member.is_active ? ", so deactivate them instead if they may come back." : "."}
          </DialogDescription>
        </DialogHeader>
        <UserHandle user={member} size="lg" />
        <FormStatus error={remove.error?.message} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate(member.id, { onSuccess: onRemoved })}
          >
            {remove.isPending ? "Removing..." : "Remove member"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
