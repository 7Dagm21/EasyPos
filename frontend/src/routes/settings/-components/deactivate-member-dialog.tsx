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
import { useSetMemberActive } from "../-queries";
import type { Member } from "../-type";

interface DeactivateMemberDialogProps {
  member: Member;
  onClose: () => void;
  onDone: () => void;
}

/** Deactivates an active member, or activates a deactivated one. */
export function DeactivateMemberDialog({ member, onClose, onDone }: DeactivateMemberDialogProps) {
  const setActive = useSetMemberActive();
  const isDeactivating = member.is_active;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isDeactivating ? "Deactivate this member?" : "Activate this member?"}</DialogTitle>
          <DialogDescription>
            {isDeactivating
              ? "They are signed out right away and can't sign in until you activate them. Their account, role, and past sales are kept."
              : "They can sign in again with the same password and role."}
          </DialogDescription>
        </DialogHeader>
        <UserHandle user={member} size="lg" />
        <FormStatus error={setActive.error?.message} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={isDeactivating ? "destructive" : "default"}
            disabled={setActive.isPending}
            onClick={() =>
              setActive.mutate({ id: member.id, isActive: !isDeactivating }, { onSuccess: onDone })
            }
          >
            {setActive.isPending ? "Saving..." : isDeactivating ? "Deactivate" : "Activate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
