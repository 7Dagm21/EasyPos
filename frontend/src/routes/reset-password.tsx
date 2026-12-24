import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { resetPasswordRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ResetSearch {
  uid?: string;
  token?: string;
}

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search: Record<string, unknown>): ResetSearch => ({
    uid: typeof search.uid === "string" ? search.uid : "",
    token: typeof search.token === "string" ? search.token : "",
  }),
  beforeLoad: ({ context }) => {
    if (context.auth.isAuthenticated) {
      throw redirect({ to: "/" });
    }
  },
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { uid = "", token = "" } = Route.useSearch();
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [clientError, setClientError] = useState("");

  const resetMutation = useMutation({
    mutationFn: () =>
      resetPasswordRequest({
        uid,
        token,
        new_password: newPassword,
        new_password_confirm: newPasswordConfirm,
      }),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");
    if (!uid || !token) {
      setClientError("Invalid or incomplete password reset link.");
      return;
    }
    if (!newPassword || !newPasswordConfirm) {
      setClientError("Both password fields are required.");
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setClientError("Passwords do not match.");
      return;
    }
    resetMutation.mutate();
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <KeyRound className="h-5 w-5" />
              Reset Password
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
          <CardDescription>Enter your new password below.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {resetMutation.isSuccess ? (
            <div className="space-y-4 rounded-md border bg-muted/40 p-4 text-sm">
              <p className="font-medium text-foreground">{resetMutation.data.message}</p>
              <Link to="/login" className="inline-block w-full">
                <Button type="button" className="w-full">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="reset_pw" className="text-sm font-medium">
                  New Password
                </label>
                <Input
                  id="reset_pw"
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reset_pw_confirm" className="text-sm font-medium">
                  Confirm New Password
                </label>
                <Input
                  id="reset_pw_confirm"
                  type={showPasswords ? "text" : "password"}
                  value={newPasswordConfirm}
                  onChange={(e) => setNewPasswordConfirm(e.target.value)}
                  required
                />
              </div>

              {(clientError || resetMutation.error?.message) && (
                <p className="text-sm font-medium text-destructive">
                  {clientError || resetMutation.error?.message}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={resetMutation.isPending}>
                {resetMutation.isPending ? "Resetting..." : "Reset Password"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
