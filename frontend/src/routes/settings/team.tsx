import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddMemberDialog } from "./-components/add-member-dialog";
import { MemberList } from "./-components/member-list";
import { membersQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/team")({
  component: TeamPage,
});

function TeamPage() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const [isAdding, setIsAdding] = useState(false);
  const { data: members, error, refetch } = useQuery(membersQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Team" description="People who can sign in to your store.">
        <Button onClick={() => setIsAdding(true)}>
          <UserPlus />
          {isOwner ? "Add member" : "Add cashier"}
        </Button>
      </PageHeader>
      {members ? (
        <MemberList members={members} />
      ) : error ? (
        <ErrorState
          title="Couldn't load your team"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-60 rounded-xl" />
      )}
      {isAdding && <AddMemberDialog canChooseRole={isOwner} onClose={() => setIsAdding(false)} />}
    </div>
  );
}
