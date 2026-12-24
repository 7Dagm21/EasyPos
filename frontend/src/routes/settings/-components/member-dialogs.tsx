import type { Member, MemberRole } from "../-type";
import { ChangeRoleDialog } from "./change-role-dialog";
import { EditMemberDialog } from "./edit-member-dialog";
import { RemoveMemberDialog } from "./remove-member-dialog";
import { DeactivateMemberDialog } from "./deactivate-member-dialog";

export interface MemberAction {
  /** "deactivate" also activates a member who is already deactivated. */
  type: "edit" | "change-role" | "deactivate" | "remove";
  /** The member as they were before the action. */
  member: Member;
}

interface MemberDialogsProps {
  action: MemberAction | null;
  onClose: () => void;
  onDone?: (action: MemberAction) => void;
}

/** The dialog for the chosen action, shared by the team list and the member page. */
export function MemberDialogs({ action, onClose, onDone }: MemberDialogsProps) {
  if (!action) {
    return null;
  }
  const { type, member } = action;
  const finish = () => {
    onClose();
    onDone?.(action);
  };

  if (type === "edit") {
    return <EditMemberDialog member={member} onClose={onClose} onSaved={finish} />;
  }
  if (type === "remove") {
    return <RemoveMemberDialog member={member} onClose={onClose} onRemoved={finish} />;
  }
  if (type === "deactivate") {
    return <DeactivateMemberDialog member={member} onClose={onClose} onDone={finish} />;
  }
  return isEditable(member) ? (
    <ChangeRoleDialog member={member} onClose={onClose} onChanged={finish} />
  ) : null;
}

function isEditable(member: Member): member is Member & { role: MemberRole } {
  return member.role !== "owner";
}
