import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { FormStatus } from "@/components/form-status";
import { Badge } from "@/components/ui/badge";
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
import { useOpenWorkspace, workspacesQueryOptions } from "../-queries";
import { NewStoreDialog } from "./new-store-dialog";
import { RoleBadge } from "./role-badge";

/** Every store the user belongs to. Opening one changes what the whole app shows. */
export function WorkspacesCard({ canCreate }: { canCreate: boolean }) {
  const { data: workspaces, error } = useQuery(workspacesQueryOptions());
  const open = useOpenWorkspace();
  const [isCreating, setIsCreating] = useState(false);
  const [createdName, setCreatedName] = useState<string>();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Workspaces</CardTitle>
        <CardDescription>
          Each store has its own products, stock, sales, and team. Switching applies on
          all your devices.
        </CardDescription>
        {canCreate && (
          <CardAction>
            <Button variant="outline" onClick={() => setIsCreating(true)}>
              <Plus />
              New store
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {createdName && (
          <p role="status" className="text-sm">
            You are now in {createdName}.{" "}
            <Link to="/settings/team" className="text-primary underline underline-offset-4">
              Add members
            </Link>
          </p>
        )}
        {workspaces ? (
          <ul className="divide-y">
            {workspaces.map(({ id, name, role, is_open }) => (
              <li key={id} className="flex min-h-14 items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1 font-medium break-words">{name}</span>
                <RoleBadge role={role} />
                <span className="flex w-16 justify-end">
                  {is_open ? (
                    <Badge variant="secondary">Current</Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={`Switch to ${name}`}
                      disabled={open.isPending}
                      onClick={() => {
                        setCreatedName(undefined);
                        open.mutate(id);
                      }}
                    >
                      Switch
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          !error && <Skeleton className="h-14 rounded-lg" />
        )}
        {(error || open.error) && <FormStatus error={error?.message ?? open.error?.message} />}
      </CardContent>
      {isCreating && (
        <NewStoreDialog onClose={() => setIsCreating(false)} onCreated={setCreatedName} />
      )}
    </Card>
  );
}
