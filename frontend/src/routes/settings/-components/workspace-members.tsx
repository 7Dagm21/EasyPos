import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState } from "@/components/error-state";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UserHandle } from "@/components/user-handle";
import { workspaceMembersQueryOptions } from "../-queries";
import type { Member, Workspace } from "../-type";
import { RoleBadge } from "./role-badge";

const PAGE_SIZE = 10;

/** Who works in a store. Members are managed on the Team page, which shows the current store. */
export function WorkspaceMembers({ workspace }: { workspace: Workspace }) {
  const { data: members, error, refetch } = useQuery(workspaceMembersQueryOptions(workspace.id));
  const [page, setPage] = useState(1);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Members</CardTitle>
        <CardDescription>
          {workspace.is_open
            ? "Open a member to see their details and history."
            : "Switch to this store to add or manage its members."}
        </CardDescription>
        {workspace.is_open && (
          <CardAction>
            <Button variant="outline" asChild>
              <Link to="/settings/team/new">
                <UserPlus />
                {workspace.role === "owner" ? "Add member" : "Add cashier"}
              </Link>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {members ? (
          <>
            <ul className="divide-y">
              {members.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((member) => (
                <li key={member.id} className="py-3 first:pt-0">
                  {workspace.is_open ? (
                    <Link
                      to="/settings/team/$memberId"
                      params={{ memberId: String(member.id) }}
                      className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring [&:hover_p:first-child]:underline"
                    >
                      <MemberSummary member={member} />
                    </Link>
                  ) : (
                    <MemberSummary member={member} />
                  )}
                </li>
              ))}
            </ul>
            <Pagination
              label="Member pages"
              page={page}
              pageSize={PAGE_SIZE}
              total={members.length}
              onChange={setPage}
            />
          </>
        ) : error ? (
          <ErrorState
            title="Couldn't load the members"
            message={error.message}
            onRetry={() => void refetch()}
          />
        ) : (
          <Skeleton className="h-24 rounded-lg" />
        )}
      </CardContent>
    </Card>
  );
}

function MemberSummary({ member }: { member: Member }) {
  const { user } = useAuth();
  return (
    <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <UserHandle
        user={member}
        note={member.username === user?.username ? "(you)" : undefined}
        className="min-w-0 flex-1 basis-52"
      />
      <RoleBadge role={member.role} isInactive={!member.is_active} />
    </span>
  );
}
