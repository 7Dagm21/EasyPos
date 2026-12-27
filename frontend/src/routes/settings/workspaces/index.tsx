import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Store } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { NewStoreDialog } from "../-components/new-store-dialog";
import { RoleBadge } from "../-components/role-badge";
import { useOpenWorkspace, workspacesQueryOptions } from "../-queries";
import type { Workspace } from "../-type";

export const Route = createFileRoute("/settings/workspaces/")({
  component: WorkspacesPage,
});

function WorkspacesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canCreate = canManageStore(user);
  const [isCreating, setIsCreating] = useState(false);
  const { data: workspaces, error, refetch } = useQuery(workspacesQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspaces"
        description="Each store has its own products, stock, sales, and team."
      >
        {canCreate && (
          <Button onClick={() => setIsCreating(true)}>
            <Plus />
            New store
          </Button>
        )}
      </PageHeader>
      {workspaces ? (
        <WorkspaceList workspaces={workspaces} />
      ) : error ? (
        <ErrorState
          title="Couldn't load your stores"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-40 rounded-2xl" />
      )}
      {isCreating && (
        <NewStoreDialog
          onClose={() => setIsCreating(false)}
          onCreated={({ id }) =>
            void navigate({
              to: "/settings/workspaces/$workspaceId",
              params: { workspaceId: String(id) },
            })
          }
        />
      )}
    </div>
  );
}

function WorkspaceList({ workspaces }: { workspaces: Workspace[] }) {
  const open = useOpenWorkspace();

  return (
    <div className="space-y-4">
      <Card className="py-0">
        <ul className="divide-y">
          {workspaces.map(({ id, name, description, role, member_count, is_open }) => (
            <li key={id} className="flex items-center gap-3 p-4 text-sm">
              <Link
                to="/settings/workspaces/$workspaceId"
                params={{ workspaceId: String(id) }}
                className="group flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-nowrap"
              >
                <span className="flex min-w-0 flex-1 basis-52 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                    <Store className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:underline">{name}</span>
                    <span className="block truncate text-muted-foreground">
                      {description || "No description"}
                    </span>
                  </span>
                </span>
                <span className="w-24 text-muted-foreground tabular-nums">
                  {member_count} {member_count === 1 ? "member" : "members"}
                </span>
                <span className="w-20">
                  <RoleBadge role={role} />
                </span>
              </Link>
              <span className="flex w-18 shrink-0 justify-end">
                {is_open ? (
                  <Badge variant="secondary">Current</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Switch to ${name}`}
                    disabled={open.isPending}
                    isBusy={open.isPending && open.variables === id}
                    onClick={() => open.mutate(id)}
                  >
                    Switch
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      {open.error && <FormStatus error={open.error.message} />}
      {workspaces.length > 1 && (
        <p className="text-sm text-muted-foreground">
          The app shows your current store. Switching applies on all your devices.
        </p>
      )}
    </div>
  );
}
