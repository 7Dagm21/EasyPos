import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { BackLink } from "../-components/back-link";
import { StoreForm } from "../-components/store-form";
import { WorkspaceMembers } from "../-components/workspace-members";
import { useOpenWorkspace, workspaceQueryOptions } from "../-queries";
import { ROLE_LABELS } from "../-roles";
import type { Workspace } from "../-type";

export const Route = createFileRoute("/settings/workspaces/$workspaceId")({
  component: WorkspacePage,
});

function WorkspacePage() {
  const { workspaceId } = Route.useParams();
  const { data: workspace, error, refetch } = useQuery(workspaceQueryOptions(workspaceId));

  return (
    <div className="space-y-6">
      <BackLink to="/settings/workspaces">Workspaces</BackLink>
      {workspace ? (
        <WorkspaceDetails key={workspace.id} workspace={workspace} />
      ) : error ? (
        <ErrorState
          title="Couldn't open this store"
          message={
            error instanceof ApiError && error.status === 404
              ? "You don't belong to it. You may have been removed."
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

function WorkspaceDetails({ workspace }: { workspace: Workspace }) {
  const open = useOpenWorkspace();
  const facts = [
    ["Owner", workspace.owner_name],
    ["Your role", ROLE_LABELS[workspace.role]],
    ["Members", workspace.member_count],
    ["Created", formatDate(workspace.created_at)],
  ];

  return (
    <>
      <PageHeader title={workspace.name} description={workspace.description}>
        {workspace.is_open ? (
          <Badge variant="secondary">Current</Badge>
        ) : (
          <Button disabled={open.isPending} onClick={() => open.mutate(workspace.id)}>
            Switch to this store
          </Button>
        )}
      </PageHeader>
      {open.error && <FormStatus error={open.error.message} />}
      <Card>
        <CardContent>
          <dl className="grid grid-cols-2 gap-5 text-sm sm:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      {workspace.role === "owner" && <StoreForm store={workspace} />}
      {workspace.role !== "cashier" && <WorkspaceMembers workspace={workspace} />}
    </>
  );
}
