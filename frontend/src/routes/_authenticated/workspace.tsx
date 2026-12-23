import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import {
  ApiError,
  createWorkspaceRequest,
  fetchMyWorkspace,
  updateWorkspaceRequest,
} from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/workspace")({
  component: WorkspacePage,
});

function WorkspacePage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [clientError, setClientError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const workspaceQuery = useQuery({
    queryKey: ["auth", "workspace"],
    queryFn: fetchMyWorkspace,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      return failureCount < 2;
    },
  });

  useEffect(() => {
    if (workspaceQuery.data) {
      setName(workspaceQuery.data.name);
      setDescription(workspaceQuery.data.description || "");
    }
  }, [workspaceQuery.data]);

  const createMutation = useMutation({
    mutationFn: () => createWorkspaceRequest({ name: name.trim(), description: description.trim() }),
    onSuccess: (created) => {
      queryClient.setQueryData(["auth", "workspace"], created);
      setSuccessMessage("Private workspace created successfully.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => updateWorkspaceRequest({ name: name.trim(), description: description.trim() }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["auth", "workspace"], updated);
      setSuccessMessage("Workspace details updated successfully.");
    },
  });

  const isMissingWorkspace =
    workspaceQuery.error instanceof ApiError && workspaceQuery.error.status === 404;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");
    setSuccessMessage("");

    if (!name.trim()) {
      setClientError("Workspace name is required.");
      return;
    }

    if (isMissingWorkspace) {
      createMutation.mutate();
    } else {
      updateMutation.mutate();
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const errorMessage =
    clientError ||
    createMutation.error?.message ||
    updateMutation.error?.message ||
    (!isMissingWorkspace && workspaceQuery.error ? workspaceQuery.error.message : "");

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Private Workspace
          </CardTitle>
          <CardDescription>
            {isMissingWorkspace
              ? "Create your private store workspace."
              : "View and manage your private EasyPOS workspace details."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {workspaceQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading workspace...</p>
          ) : (
            <>
              {workspaceQuery.data && (
                <div className="rounded-md border bg-muted/40 p-4 text-sm">
                  <p>
                    <span className="font-medium">Owner:</span>{" "}
                    <code className="font-mono">{workspaceQuery.data.owner_username}</code>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Workspace ID #{workspaceQuery.data.id} • Last updated{" "}
                    {new Date(workspaceQuery.data.updated_at).toLocaleString()}
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="workspace_name" className="text-sm font-medium">
                    Workspace / Store Name
                  </label>
                  <Input
                    id="workspace_name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="My Retail Store"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="workspace_description" className="text-sm font-medium">
                    Description (Optional)
                  </label>
                  <Input
                    id="workspace_description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Main retail branch"
                  />
                </div>

                {errorMessage && (
                  <p className="text-sm font-medium text-destructive">{errorMessage}</p>
                )}
                {successMessage && (
                  <p className="text-sm font-medium text-emerald-600">{successMessage}</p>
                )}

                <Button type="submit" disabled={isSaving}>
                  {isSaving
                    ? "Saving..."
                    : isMissingWorkspace
                      ? "Create Workspace"
                      : "Save Workspace Changes"}
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
