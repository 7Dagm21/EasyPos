import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, Users } from "lucide-react";
import {
  ApiError,
  createWorkspaceMemberRequest,
  createWorkspaceRequest,
  fetchMyWorkspace,
  fetchWorkspaceMembers,
  removeWorkspaceMemberRequest,
  updateWorkspaceMemberRoleRequest,
  updateWorkspaceRequest,
} from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/workspace")({
  component: WorkspacePage,
});

function WorkspacePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [clientError, setClientError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [memberUsername, setMemberUsername] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberFullName, setMemberFullName] = useState("");
  const [memberPassword, setMemberPassword] = useState("");
  const [memberRole, setMemberRole] = useState<"manager" | "cashier">("cashier");
  const [memberError, setMemberError] = useState("");
  const [memberSuccess, setMemberSuccess] = useState("");

  const isOwner = user?.role === "owner";
  const canManageMembers = user?.role === "owner" || user?.role === "manager";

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

  const membersQuery = useQuery({
    queryKey: ["auth", "workspace", "members"],
    queryFn: fetchWorkspaceMembers,
    enabled: Boolean(workspaceQuery.data) && canManageMembers,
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

  const addMemberMutation = useMutation({
    mutationFn: () =>
      createWorkspaceMemberRequest({
        username: memberUsername.trim(),
        email: memberEmail.trim(),
        full_name: memberFullName.trim(),
        password: memberPassword,
        role: isOwner ? memberRole : "cashier",
      }),
    onSuccess: () => {
      setMemberUsername("");
      setMemberEmail("");
      setMemberFullName("");
      setMemberPassword("");
      setMemberSuccess("Workspace member added successfully.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "workspace", "members"] });
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: number; role: "manager" | "cashier" }) =>
      updateWorkspaceMemberRoleRequest(memberId, role),
    onSuccess: () => {
      setMemberSuccess("Member role updated.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "workspace", "members"] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: number) => removeWorkspaceMemberRequest(memberId),
    onSuccess: () => {
      setMemberSuccess("Member removed from workspace.");
      void queryClient.invalidateQueries({ queryKey: ["auth", "workspace", "members"] });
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

  function handleAddMember(event: React.FormEvent) {
    event.preventDefault();
    setMemberError("");
    setMemberSuccess("");
    if (!memberUsername.trim() || !memberEmail.trim() || !memberFullName.trim() || !memberPassword) {
      setMemberError("All member fields are required.");
      return;
    }
    addMemberMutation.mutate();
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const errorMessage =
    clientError ||
    createMutation.error?.message ||
    updateMutation.error?.message ||
    (!isMissingWorkspace && workspaceQuery.error ? workspaceQuery.error.message : "");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Private Workspace
            </span>
            {user && (
              <Badge variant="outline" className="capitalize">
                Role: {user.role}
              </Badge>
            )}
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
                    disabled={!isMissingWorkspace && !isOwner}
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
                    disabled={!isMissingWorkspace && !isOwner}
                  />
                </div>

                {errorMessage && (
                  <p className="text-sm font-medium text-destructive">{errorMessage}</p>
                )}
                {successMessage && (
                  <p className="text-sm font-medium text-emerald-600">{successMessage}</p>
                )}

                {isMissingWorkspace || isOwner ? (
                  <Button type="submit" disabled={isSaving}>
                    {isSaving
                      ? "Saving..."
                      : isMissingWorkspace
                        ? "Create Workspace"
                        : "Save Workspace Changes"}
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Only workspace owners can edit workspace settings.
                  </p>
                )}
              </form>
            </>
          )}
        </CardContent>
      </Card>

      {canManageMembers && workspaceQuery.data && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Workspace Members &amp; Roles
            </CardTitle>
            <CardDescription>
              {isOwner
                ? "Add and manage Manager and Cashier accounts in your workspace."
                : "View workspace members and add Cashier accounts."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {membersQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading members...</p>
            ) : membersQuery.data ? (
              <div className="space-y-2">
                {membersQuery.data.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {m.full_name}{" "}
                        <span className="text-xs text-muted-foreground">(@{m.username})</span>
                      </p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {m.role}
                      </Badge>
                      {isOwner && m.role !== "owner" && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              roleMutation.mutate({
                                memberId: m.id,
                                role: m.role === "manager" ? "cashier" : "manager",
                              })
                            }
                          >
                            Make {m.role === "manager" ? "Cashier" : "Manager"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => removeMutation.mutate(m.id)}
                          >
                            Remove
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <form onSubmit={handleAddMember} className="space-y-3 border-t pt-4" noValidate>
              <h4 className="text-sm font-semibold">Add Workspace Member</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  placeholder="Full Name"
                  value={memberFullName}
                  onChange={(e) => setMemberFullName(e.target.value)}
                />
                <Input
                  placeholder="Username"
                  value={memberUsername}
                  onChange={(e) => setMemberUsername(e.target.value)}
                />
                <Input
                  type="email"
                  placeholder="Email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                />
                <Input
                  type="password"
                  placeholder="Password"
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                />
              </div>
              {isOwner && (
                <div className="flex items-center gap-3 text-sm">
                  <label htmlFor="member_role" className="font-medium">
                    Role:
                  </label>
                  <select
                    id="member_role"
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as "manager" | "cashier")}
                    className="rounded-md border bg-background px-3 py-1.5 text-sm"
                  >
                    <option value="cashier">Cashier</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              )}
              {(memberError ||
                addMemberMutation.error?.message ||
                roleMutation.error?.message ||
                removeMutation.error?.message) && (
                <p className="text-sm font-medium text-destructive">
                  {memberError ||
                    addMemberMutation.error?.message ||
                    roleMutation.error?.message ||
                    removeMutation.error?.message}
                </p>
              )}
              {memberSuccess && (
                <p className="text-sm font-medium text-emerald-600">{memberSuccess}</p>
              )}
              <Button type="submit" disabled={addMemberMutation.isPending}>
                {addMemberMutation.isPending ? "Adding..." : "Add Member"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
