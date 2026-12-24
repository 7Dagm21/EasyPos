import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { FormStatus } from "@/components/form-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { UserHandle } from "@/components/user-handle";
import { useUpdateMemberRole } from "../-queries";
import type { Member } from "../-type";
import { RemoveMemberDialog } from "./remove-member-dialog";
import { RoleSelect } from "./role-select";

export function MemberList({ members }: { members: Member[] }) {
  const { user } = useAuth();
  const [removing, setRemoving] = useState<Member | null>(null);
  const updateRole = useUpdateMemberRole();
  const isOwner = user?.role === "owner";

  return (
    <div className="space-y-3">
      <FormStatus error={updateRole.error?.message} />
      <Card className="py-0">
        <ul className="divide-y">
          {members.map((member) => {
            const isSelf = member.username === user?.username;
            // The server enforces the same rules: owners manage everyone, managers only cashiers.
            const canRemove =
              !isSelf && (isOwner ? member.role !== "owner" : member.role === "cashier");
            return (
              <li key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
                <UserHandle
                  user={member}
                  size="lg"
                  note={isSelf ? "(you)" : undefined}
                  className="flex-1 basis-56"
                />
                {/* Members sign in with their username, so keep it visible beside the email. */}
                <p className="truncate text-muted-foreground sm:w-40">
                  Username: <span className="text-foreground">{member.username}</span>
                </p>
                <div className="flex items-center gap-2 sm:w-52 sm:justify-end">
                  {isOwner && !isSelf && member.role !== "owner" ? (
                    <RoleSelect
                      label={`Role for ${member.full_name}`}
                      value={member.role}
                      disabled={updateRole.isPending}
                      onChange={(role) => updateRole.mutate({ id: member.id, role })}
                    />
                  ) : (
                    <Badge variant="secondary" className="capitalize">
                      {member.role}
                    </Badge>
                  )}
                  {canRemove && (
                    <Button
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove ${member.full_name}`}
                      onClick={() => setRemoving(member)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      {removing && <RemoveMemberDialog member={removing} onClose={() => setRemoving(null)} />}
    </div>
  );
}
