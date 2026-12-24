import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { UserHandle } from "@/components/user-handle";
import { ApiError } from "@/lib/api-client";
import { formatDate, formatDateTime } from "@/lib/utils";
import { type MemberAction, MemberDialogs } from "../-components/member-dialogs";
import { MemberHistory } from "../-components/member-history";
import { RoleBadge } from "../-components/role-badge";
import { memberQueryOptions } from "../-queries";
import { memberPermissions, ROLE_SUMMARIES } from "../-roles";
import type { Member } from "../-type";

export const Route = createFileRoute("/settings/team/$memberId")({
  component: MemberPage,
});

function MemberPage() {
  const { memberId } = Route.useParams();
  const { data: member, error, refetch } = useQuery(memberQueryOptions(memberId));

  return (
    <div className="space-y-6">
      <Link
        to="/settings/team"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Team
      </Link>
      {member ? (
        <MemberDetails member={member} />
      ) : error ? (
        <ErrorState
          title="Couldn't open this member"
          message={
            error instanceof ApiError && error.status === 404
              ? "They aren't in your store. They may have been removed."
              : error.message
          }
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-80 rounded-xl" />
      )}
    </div>
  );
}

function MemberDetails({ member }: { member: Member }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [action, setAction] = useState<MemberAction | null>(null);
  const { isSelf, canChangeRole, canEdit, canManage } = memberPermissions(user, member);
  const facts = [
    ["Username", member.username],
    ["Email", member.email || "None"],
    ["Phone", member.phone || "None"],
    ["Status", member.is_active ? "Active" : "Inactive"],
    ["Sign-in codes", member.otp_enabled ? "On" : "Off"],
    ["Joined", formatDate(member.created_at)],
    ["Last sign-in", member.last_login ? formatDateTime(member.last_login) : "Never"],
  ];

  return (
    <>
      <PageHeader title={member.full_name} description={isSelf ? "This is you." : undefined} />
      <Card>
        <CardContent className="space-y-6">
          <UserHandle user={member} size="lg" />
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          {canEdit && (
            <Button variant="outline" onClick={() => setAction({ type: "edit", member })}>
              Edit details
            </Button>
          )}
          {canManage && !canEdit && (
            <p className="text-sm text-muted-foreground">
              They also belong to another store, so only they can change these details.
            </p>
          )}
          {isSelf && (
            <Button variant="outline" asChild>
              <Link to="/settings/profile">Edit your profile</Link>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Role <RoleBadge role={member.role} />
          </CardTitle>
          <CardDescription>
            {ROLE_SUMMARIES[member.role]}{" "}
            {user?.role === "owner" && (
              <Link to="/settings/roles" className="text-primary underline underline-offset-4">
                Compare roles
              </Link>
            )}
          </CardDescription>
        </CardHeader>
        {canChangeRole && (
          <CardContent>
            <Button variant="outline" onClick={() => setAction({ type: "change-role", member })}>
              Change role
            </Button>
          </CardContent>
        )}
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Access
              <Badge variant={member.is_active ? "secondary" : "destructive"}>
                {member.is_active ? "Active" : "Inactive"}
              </Badge>
            </CardTitle>
            <CardDescription>
              {member.is_active
                ? "Deactivate them to block sign-in for a while, or remove them for good. Past sales are kept either way."
                : "They can't sign in until you activate them."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAction({ type: "deactivate", member })}>
              {member.is_active ? "Deactivate" : "Activate"}
            </Button>
            <Button variant="destructive" onClick={() => setAction({ type: "remove", member })}>
              Remove from store
            </Button>
          </CardContent>
        </Card>
      )}

      {(isSelf || canManage) && <MemberHistory key={member.id} member={member} />}

      <MemberDialogs
        action={action}
        onClose={() => setAction(null)}
        onDone={({ type }) => {
          if (type === "remove") {
            void navigate({ to: "/settings/team", replace: true });
          }
        }}
      />
    </>
  );
}
