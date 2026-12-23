import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, UserCircle } from "lucide-react";
import { changePasswordRequest, fetchProfile, updateProfileRequest } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { updateSessionUser } = useAuth();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [clientError, setClientError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwClientError, setPwClientError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");

  const profileQuery = useQuery({
    queryKey: ["auth", "profile"],
    queryFn: fetchProfile,
  });

  useEffect(() => {
    if (profileQuery.data) {
      setFullName(profileQuery.data.full_name);
      setEmail(profileQuery.data.email || "");
    }
  }, [profileQuery.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateProfileRequest({
        full_name: fullName.trim(),
        email: email.trim(),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["auth", "profile"], updated);
      updateSessionUser({ full_name: updated.full_name, email: updated.email });
      setSuccessMessage(
        updated.is_email_verified
          ? "Profile updated successfully."
          : "Profile updated. Your new email address requires OTP verification."
      );
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      changePasswordRequest({
        current_password: currentPassword,
        new_password: newPassword,
        new_password_confirm: newPasswordConfirm,
      }),
    onSuccess: (data) => {
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      setPwSuccess(data.message);
    },
  });

  function handleChangePassword(event: React.FormEvent) {
    event.preventDefault();
    setPwClientError("");
    setPwSuccess("");
    if (!currentPassword || !newPassword || !newPasswordConfirm) {
      setPwClientError("All password fields are required.");
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setPwClientError("New passwords do not match.");
      return;
    }
    changePasswordMutation.mutate();
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");
    setSuccessMessage("");

    if (!fullName.trim()) {
      setClientError("Full name cannot be blank.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setClientError("Please enter a valid email address.");
      return;
    }
    updateMutation.mutate();
  }

  const errorMessage =
    clientError || updateMutation.error?.message || profileQuery.error?.message || "";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCircle className="h-5 w-5" />
            My Profile
          </CardTitle>
          <CardDescription>
            View your account details, workspace role, and update your personal information.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {profileQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading profile...</p>
          ) : profileQuery.data ? (
            <>
              <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-4 text-sm">
                <span>
                  <strong>Username:</strong>{" "}
                  <code className="font-mono">{profileQuery.data.username}</code>
                </span>
                <Badge variant="outline" className="capitalize">
                  Role: {profileQuery.data.role}
                </Badge>
                <Badge variant={profileQuery.data.is_email_verified ? "secondary" : "destructive"}>
                  {profileQuery.data.is_email_verified ? "Email Verified" : "Email Unverified"}
                </Badge>
                {profileQuery.data.workspace && (
                  <Badge variant="secondary">
                    Workspace: {profileQuery.data.workspace.name}
                  </Badge>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="profile_full_name" className="text-sm font-medium">
                    Full Name
                  </label>
                  <Input
                    id="profile_full_name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile_email" className="text-sm font-medium">
                    Email Address
                  </label>
                  <Input
                    id="profile_email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Changing your email address requires verifying the new email with an OTP.
                  </p>
                </div>

                {errorMessage && (
                  <p className="text-sm font-medium text-destructive">{errorMessage}</p>
                )}
                {successMessage && (
                  <div className="space-y-1 text-sm font-medium text-emerald-600">
                    <p>{successMessage}</p>
                    {!profileQuery.data.is_email_verified && (
                      <Link
                        to="/verify-otp"
                        search={{ email: profileQuery.data.email }}
                        className="inline-block text-xs text-primary underline-offset-4 hover:underline"
                      >
                        Verify new email with OTP
                      </Link>
                    )}
                  </div>
                )}

                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Saving..." : "Save Profile"}
                </Button>
              </form>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Change Password
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowPasswords((prev) => !prev)}
            >
              {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </CardTitle>
          <CardDescription>
            Update your password using your current password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="current_password" className="text-sm font-medium">
                Current Password
              </label>
              <Input
                id="current_password"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new_password" className="text-sm font-medium">
                New Password
              </label>
              <Input
                id="new_password"
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new_password_confirm" className="text-sm font-medium">
                Confirm New Password
              </label>
              <Input
                id="new_password_confirm"
                type={showPasswords ? "text" : "password"}
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                required
              />
            </div>

            {(pwClientError || changePasswordMutation.error?.message) && (
              <p className="text-sm font-medium text-destructive">
                {pwClientError || changePasswordMutation.error?.message}
              </p>
            )}
            {pwSuccess && <p className="text-sm font-medium text-emerald-600">{pwSuccess}</p>}

            <Button type="submit" disabled={changePasswordMutation.isPending}>
              {changePasswordMutation.isPending ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
