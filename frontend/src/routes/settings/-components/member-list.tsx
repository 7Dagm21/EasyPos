import { Link } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserHandle } from "@/components/user-handle";
import { formatDate } from "@/lib/utils";
import { memberPermissions } from "../-roles";
import type { Member } from "../-type";
import type { MemberAction } from "./member-dialogs";
import { RoleBadge } from "./role-badge";

interface MemberListProps {
  members: Member[];
  onAction: (action: MemberAction) => void;
}

export function MemberList({ members, onAction }: MemberListProps) {
  const { user } = useAuth();

  return (
    <Card className="py-0">
      <ul className="divide-y">
        {members.map((member) => {
          const { isSelf, canChangeRole, canEdit, canManage } = memberPermissions(user, member);
          return (
            <li key={member.id} className="flex items-center gap-3 p-4">
              <Link
                to="/settings/team/$memberId"
                params={{ memberId: String(member.id) }}
                className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-nowrap [&:hover_p:first-child]:underline"
              >
                <UserHandle
                  user={member}
                  size="lg"
                  note={isSelf ? "(you)" : undefined}
                  className="flex-1 basis-52"
                />
                {/* Members can sign in with their username, so keep it visible. */}
                <span className="hidden w-40 text-sm text-muted-foreground sm:block">
                  <span className="block truncate">@{member.username}</span>
                  <span className="block text-xs">
                    {member.last_login
                      ? `Last sign-in ${formatDate(member.last_login, "short")}`
                      : "Never signed in"}
                  </span>
                </span>
                <span className="w-40">
                  <RoleBadge role={member.role} isInactive={!member.is_active} />
                </span>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Actions for ${member.full_name}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem asChild>
                    <Link
                      to="/settings/team/$memberId"
                      params={{ memberId: String(member.id) }}
                    >
                      View details
                    </Link>
                  </DropdownMenuItem>
                  {canEdit && (
                    <DropdownMenuItem onSelect={() => onAction({ type: "edit", member })}>
                      Edit details
                    </DropdownMenuItem>
                  )}
                  {canChangeRole && (
                    <DropdownMenuItem onSelect={() => onAction({ type: "change-role", member })}>
                      Change role
                    </DropdownMenuItem>
                  )}
                  {canManage && (
                    <DropdownMenuItem onSelect={() => onAction({ type: "deactivate", member })}>
                      {member.is_active ? "Deactivate" : "Activate"}
                    </DropdownMenuItem>
                  )}
                  {canManage && (
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => onAction({ type: "remove", member })}
                    >
                      Remove
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
